import merchantPubkeys from "../data/market-merchants.json"

// Demo store (not part of the shop template): in mock mode only, the demo
// seller that `bun run setup` creates on this machine is added to the
// curated list (VITE_DEMO_SELLER_PUBKEY in .env.mock.local), so its sample
// products show to visitors who are not signed in. vite.config.ts imports
// this file outside Vite, where import.meta.env does not exist: hence `?.`.
const demoSellerPubkey =
  import.meta.env?.MODE === "mock"
    ? import.meta.env.VITE_DEMO_SELLER_PUBKEY?.trim()
    : undefined

/** Repository-owned discovery scope. Updates go through ordinary PR review. */
export const MARKET_MERCHANT_PUBKEYS: string[] = demoSellerPubkey
  ? [...merchantPubkeys, demoSellerPubkey]
  : merchantPubkeys
