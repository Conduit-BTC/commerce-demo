// bun run demo:seed: fills the demo store on the local relay, and only there.
// Signed with this machine's demo seller key (.demo/keys.json):
//   - the seller's profile (kind 0), and a buyer profile;
//   - the seller's private inbox (kind 10050), where orders arrive;
//   - shipping rates (kind 30406), built and signed by @conduit-markets/core's
//     own publishMerchantShippingPolicy, the function the seller app's
//     Shipping page calls;
//   - two products (kind 30402) that use those rates.
// Every event is replaceable, so running it again replaces the store instead
// of adding copies. Needs the relay running (`bun run dev`).
//
// bun run demo:seed:live (DEMO_LIVE=1) fills the live store instead, on the
// live relay (ws://127.0.0.1:7778): the same seller and buyer, but products
// and shipping priced at a few sats, because live payments are real. It
// keeps profiles that already exist there, so the Lightning address the
// seller entered in the seller app survives a re-seed.
import { join } from "node:path"
import {
  LIVE,
  LOCAL_RELAY,
  RELAY_PORT,
  SELLER,
  SELLER_URL,
  SHOP_URL,
  fail,
  fromSeller,
  hexToBytes,
  portInUse,
  readKeys,
} from "./lib"

// The relay is fixed on purpose: demo data must never reach a public relay.
function assertLocalRelay(url: string): void {
  const parsed = new URL(url)
  if (
    parsed.protocol !== "ws:" ||
    parsed.hostname !== "127.0.0.1" ||
    parsed.port !== String(RELAY_PORT)
  )
    fail(`Refusing to publish to ${url}: the demo only publishes to ws://127.0.0.1:${RELAY_PORT}.`)
}
if (process.argv.length > 2)
  fail(`This takes no arguments; it only publishes to ${LOCAL_RELAY}.`)
assertLocalRelay(LOCAL_RELAY)
if (!(await portInUse(RELAY_PORT)))
  fail(
    `The local relay is not running (${LOCAL_RELAY}).\n` +
      `Start \`bun run ${LIVE ? "dev:live" : "dev"}\` in another terminal first, then run this again.`
  )

const keys = readKeys()
const tools = await fromSeller<typeof import("nostr-tools")>("nostr-tools")
const { Relay } = await fromSeller<typeof import("nostr-tools/relay")>(
  "nostr-tools/relay"
)
const { configureConduitApp } = await fromSeller("@conduit-markets/core/config")

// Configure core as the seller app does in mock mode (seller/src/env.ts),
// with the seller app's own settings (sell.config.ts).
const sellConfig = await import(join(SELLER, "sell.config.ts"))
const unset = [
  "e2ePublicZapReceiptHints",
  "relayUrl",
  "defaultRelayUrl",
  "secondInboxRelayUrl",
  "defaultRelays",
  "appWriteRelayUrls",
  "publicRelayUrls",
  "commerceRelayUrls",
  "cacheApiUrl",
  "deploymentProfile",
  "dmCompatibilityOrderRouting",
  "nip89RelayHint",
  "nip89MarketPubkey",
  "nip89MerchantPubkey",
  "nip89MarketDTag",
  "nip89MerchantDTag",
  "checkoutPricingPolicy",
]
configureConduitApp({
  ...Object.fromEntries(unset.map((key) => [key, ""])),
  mode: "mock",
  e2eRelayUrl: LOCAL_RELAY,
  lightningNetwork: LIVE ? "mainnet" : "mock",
  runtimeHostname: "localhost",
  printRelayMap: false,
  settings: sellConfig.default,
  network: sellConfig.network,
})
const core = await fromSeller("@conduit-markets/core")
const { EVENT_KINDS } = core

const sellerKey = hexToBytes(keys.seller)
const buyerKey = hexToBytes(keys.buyer)
const seller = tools.getPublicKey(sellerKey)
const buyer = tools.getPublicKey(buyerKey)

const relay = await Relay.connect(LOCAL_RELAY)

type Filter = Parameters<typeof relay.subscribe>[0][number]
type NostrEvent = ReturnType<typeof tools.finalizeEvent>
function query(filter: Filter): Promise<NostrEvent[]> {
  return new Promise((done) => {
    const found: NostrEvent[] = []
    const sub = relay.subscribe([filter], {
      onevent: (event) => found.push(event),
      oneose: () => {
        sub.close()
        done(found)
      },
    })
  })
}

/** Newer than whatever the relay holds for this replaceable event. */
async function nextCreatedAt(filter: Filter): Promise<number> {
  const latest = Math.max(0, ...(await query(filter)).map((e) => e.created_at))
  return Math.max(Math.floor(Date.now() / 1000), latest + 1)
}

async function publish(
  secretKey: Uint8Array,
  draft: { kind: number; tags: string[][]; content: string; d?: string }
): Promise<NostrEvent> {
  const author = tools.getPublicKey(secretKey)
  const created_at = await nextCreatedAt({
    kinds: [draft.kind],
    authors: [author],
    ...(draft.d ? { "#d": [draft.d] } : {}),
  })
  const event = tools.finalizeEvent(
    { kind: draft.kind, tags: draft.tags, content: draft.content, created_at },
    secretKey
  )
  await relay.publish(event)
  return event
}

// 1. Profiles (kind 0). Written by hand: core exports no kind-0 builder.
// Live mode keeps a profile that exists (it may hold the seller's real
// Lightning address, entered in the seller app).
async function publishProfile(
  secretKey: Uint8Array,
  draft: { kind: number; tags: string[][]; content: string }
): Promise<void> {
  const author = tools.getPublicKey(secretKey)
  if (LIVE && (await query({ kinds: [EVENT_KINDS.PROFILE], authors: [author] })).length)
    return
  await publish(secretKey, draft)
}
await publishProfile(sellerKey, {
  kind: EVENT_KINDS.PROFILE,
  tags: [],
  content: JSON.stringify({
    name: "Demo Seller",
    display_name: "Demo Seller",
    about: LIVE
      ? "A demo store on a local relay. Live mode: payments are real, a few sats each."
      : "A demo store on a local relay. Test mode only: nothing here is real and no money moves.",
    picture:
      "https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?auto=format&fit=crop&w=256&h=256&q=60",
  }),
})
await publishProfile(buyerKey, {
  kind: EVENT_KINDS.PROFILE,
  tags: [],
  content: JSON.stringify({ name: "Demo Buyer", display_name: "Demo Buyer" }),
})

// 2. The seller's private inbox (kind 10050): orders are sent there. The
// seller app sets this up before its first product; written by hand, as the
// seller app writes it (core exports no builder for it).
await publish(sellerKey, {
  kind: EVENT_KINDS.PRIVATE_MESSAGE_RELAYS,
  tags: [["relay", LOCAL_RELAY]],
  content: "",
})

// 3. Shipping rates (kind 30406): the seller app's Shipping page path.
// createShippingPolicyDraft and buildShippingPolicyFromDraft make the rates;
// publishMerchantShippingPolicy builds, signs and sends the event. Its
// dependencies are core's own seams: our signer, a read of the current rates
// from the local relay, and a send to the local relay only.
const policyCoordinate: string = core.getMerchantShippingPolicyCoordinate(seller)
const draft = core.createShippingPolicyDraft()
draft.title = "Standard shipping"
draft.originCountry = "US"
draft.currency = "SATS"
draft.domestic.rules[0] = {
  ...draft.domestic.rules[0],
  country: "US",
  bands: [{ ...draft.domestic.rules[0].bands[0], maxWeight: "5000", price: LIVE ? "2" : "5000" }],
}
const policy = core.buildShippingPolicyFromDraft(draft, {
  blockedCountries: sellConfig.default.shipping.blockedCountries,
})
const [current] = (
  await query({
    kinds: [EVENT_KINDS.SHIPPING_OPTION],
    authors: [seller],
    "#d": [policyCoordinate.split(":")[2]!],
  })
).sort((a, b) => b.created_at - a.created_at)
const revision = current
  ? { eventId: current.id, createdAt: current.created_at }
  : null
let shippingEvent: NostrEvent | null = null
try {
  await core.publishMerchantShippingPolicy({
    pubkey: seller,
    policy,
    acceptedRevision: revision,
    dependencies: {
      signer: {
        getPublicKey: async () => seller,
        signEvent: async (event: Parameters<typeof tools.finalizeEvent>[0]) =>
          tools.finalizeEvent(event, sellerKey),
      },
      fetchPolicy: async () =>
        revision
          ? {
              state: "found",
              source: "relay",
              coverageComplete: true,
              revision,
              signedEvent: current,
            }
          : { state: "not_found", coverageComplete: true },
      publishEvent: async (event: NostrEvent) => {
        assertLocalRelay(LOCAL_RELAY)
        await relay.publish(event)
        shippingEvent = event
        return {
          attemptedRelayUrls: [LOCAL_RELAY],
          successfulRelayUrls: [LOCAL_RELAY],
          failedRelayUrls: [],
        }
      },
    },
  })
} catch (error) {
  // After sending, core also records the event in the browser's database,
  // which a script does not have. That step failing is expected here; a
  // failure before the event was sent is not.
  if (!shippingEvent) throw error
}

// 4. Products (kind 30402). Core's listing builder is not exported, so the
// tags are written by hand, in the order and form the seller app's builder
// writes them for a simple physical product with table shipping.
const testProducts = [
  {
    d: "demo-mug",
    title: "Demo Mug",
    price: ["21000", "SATS"],
    summary:
      "A plain white mug. A demo listing on your local relay: nothing is real and no money moves.",
    stock: 10,
    weightGrams: 350,
    image:
      "https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?auto=format&fit=crop&w=1200&q=60",
    tags: ["demo", "mug", "kitchen"],
  },
  {
    d: "demo-backpack",
    title: "Demo Backpack",
    price: ["45", "USD"],
    summary:
      "A navy everyday backpack. A demo listing on your local relay: nothing is real and no money moves.",
    stock: 5,
    weightGrams: 1200,
    image:
      "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=1200&q=60",
    tags: ["demo", "backpack", "bags"],
  },
]
// Live: real money, so a few sats each. One priced in sats, one in dollars
// (paying it converts at the current exchange rate).
const liveProducts = [
  {
    d: "live-sticker",
    title: "Live Sticker",
    price: ["21", "SATS"],
    summary:
      "A demo listing for trying real Lightning payments: 21 sats, on your local relay only.",
    stock: 100,
    weightGrams: 10,
    image:
      "https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?auto=format&fit=crop&w=1200&q=60",
    tags: ["demo", "live", "sticker"],
  },
  {
    d: "live-pin",
    title: "Live Pin",
    price: ["0.05", "USD"],
    summary:
      "A demo listing for trying real Lightning payments priced in dollars: 5 cents, on your local relay only.",
    stock: 100,
    weightGrams: 10,
    image:
      "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=1200&q=60",
    tags: ["demo", "live", "pin"],
  },
]
const products = LIVE ? liveProducts : testProducts
const pages: string[] = []
for (const product of products) {
  await publish(sellerKey, {
    kind: EVENT_KINDS.PRODUCT,
    d: product.d,
    content: product.summary,
    tags: [
      ["d", product.d],
      ["title", product.title],
      ["price", ...product.price],
      ["type", "simple", "physical"],
      ["checkout_public_zaps", "true"],
      ["checkout_zap_message_policy", "generic_only"],
      ["summary", product.summary],
      ["stock", String(product.stock)],
      ["weight", String(product.weightGrams), "g"],
      ["shipping_option", policyCoordinate],
      ["image", product.image],
      ...product.tags.map((tag) => ["t", tag]),
    ],
  })
  const address = tools.nip19.naddrEncode({
    kind: EVENT_KINDS.PRODUCT,
    pubkey: seller,
    identifier: product.d,
  })
  pages.push(`  ${product.title.padEnd(14)} ${SHOP_URL}/products/${address}`)
}
relay.close()

console.log(`
Demo store published to ${LOCAL_RELAY} (this machine only):
  "Demo Seller" with a profile, a private inbox, shipping rates
  (US addresses, ${LIVE ? "2 sats" : "5,000 sats"} up to 5 kg) and ${products.length} products.

Open:
  Shop           ${SHOP_URL}
${pages.join("\n")}
  Seller app     ${SELLER_URL}

Sign in with these keys (Sign in, then paste the secret key):
  Buyer, in the shop:         ${tools.nip19.nsecEncode(buyerKey)}
  Seller, in the seller app:  ${tools.nip19.nsecEncode(sellerKey)}

${
  LIVE
    ? `LIVE: payments are real. These keys are throwaway demo keys for this machine's
local relay; never use them anywhere else. Before a buyer can pay at checkout,
sign in to the seller app and add your Lightning address there. Use small amounts.`
    : "Demo only, never real money: these are throwaway test keys for this machine's local relay."
}`)
// Core keeps timers running for the browser; this script is done.
process.exit(0)
