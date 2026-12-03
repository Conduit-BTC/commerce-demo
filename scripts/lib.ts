// Shared by the root scripts. They have no packages of their own: nostr-tools
// and @conduit-markets/core are loaded from the seller app's node_modules
// (installed by `bun run setup`), see fromSeller().
import { existsSync, readFileSync } from "node:fs"
import { connect } from "node:net"
import { join, resolve } from "node:path"

export const ROOT = resolve(import.meta.dir, "..")
export const SHOP = join(ROOT, "shop")
export const SELLER = join(ROOT, "seller")

/**
 * Live mode (`bun run dev:live`, `bun run demo:seed:live`; DEMO_LIVE=1):
 * real Lightning payments. It has its own relay, ports and relay data, so
 * its orders, payments and browser data never mix with test mode's. Both
 * modes keep every order, listing and profile on a relay on this machine.
 */
export const LIVE = process.env.DEMO_LIVE === "1"

/** The only relay the demo uses. Never a public relay. */
export const RELAY_PORT = LIVE ? 7778 : 7777
export const LOCAL_RELAY = `ws://127.0.0.1:${RELAY_PORT}`
// Core links the shop and the seller app to each other (share links, order
// links) only on its known local port pairs: 3000/3001, 5173/5174 and
// 7000/7001. Live mode takes 5173/5174 (macOS often holds 7000 for AirPlay).
export const SHOP_PORT = LIVE ? 5173 : 3000
export const SELLER_PORT = LIVE ? 5174 : 3001
export const SHOP_URL = `http://localhost:${SHOP_PORT}`
export const SELLER_URL = `http://localhost:${SELLER_PORT}`
export const PORTS = [
  { port: RELAY_PORT, name: "local relay" },
  { port: SHOP_PORT, name: "shop" },
  { port: SELLER_PORT, name: "seller app" },
] as const

export const RELAY_DATA = join(ROOT, LIVE ? ".local-relay-live" : ".local-relay")
/** Both modes' relay data, for demo:reset. */
export const ALL_RELAY_DATA = [join(ROOT, ".local-relay"), join(ROOT, ".local-relay-live")]
export const ALL_RELAY_PORTS = [7777, 7778]

/**
 * Hides wallet connection strings and secret keys in a line of output, in
 * case an app or a tool ever prints one: terminal output ends up in logs,
 * screenshots and assistants' transcripts.
 */
export function redactSecrets(line: string): string {
  return line
    .replace(/nostr\+walletconnect:\/\/\S+/gi, "nostr+walletconnect://[hidden]")
    .replace(/\bnsec1[02-9ac-hj-np-z]{20,}/gi, "nsec1[hidden]")
}
export const DEMO_DIR = join(ROOT, ".demo")
export const KEYS_FILE = join(DEMO_DIR, "keys.json")

export interface DemoKeys {
  note: string
  /** Secret keys, 64 hex characters each. */
  seller: string
  buyer: string
}

export function fail(message: string): never {
  console.error(`\n${message}\n`)
  process.exit(1)
}

/**
 * Imports a package from the seller app's node_modules. Root scripts never
 * import a bare package name themselves: with no node_modules here, Bun
 * would try to fetch it from the npm registry.
 */
export async function fromSeller<T = any>(specifier: string): Promise<T> {
  if (!existsSync(join(SELLER, "node_modules")))
    fail("The apps are not installed yet. Run: bun run setup")
  return (await import(Bun.resolveSync(specifier, SELLER))) as T
}

export function readKeys(): DemoKeys {
  if (!existsSync(KEYS_FILE))
    fail(`No demo keys (${KEYS_FILE}). Run: bun run setup`)
  const keys = JSON.parse(readFileSync(KEYS_FILE, "utf8")) as DemoKeys
  for (const role of ["seller", "buyer"] as const)
    if (!/^[0-9a-f]{64}$/.test(keys[role] ?? ""))
      fail(`${KEYS_FILE} has no valid ${role} key. Run: bun run demo:reset, then bun run setup`)
  return keys
}

export function hexToBytes(hex: string): Uint8Array {
  return Uint8Array.from(hex.match(/../g)!.map((byte) => parseInt(byte, 16)))
}

/** True when something accepts connections on the port (IPv4 or IPv6 loopback). */
export async function portInUse(port: number): Promise<boolean> {
  const tryHost = (host: string) =>
    new Promise<boolean>((done) => {
      const socket = connect({ host, port })
      const finish = (open: boolean) => {
        socket.destroy()
        done(open)
      }
      socket.setTimeout(500, () => finish(false))
      socket.once("connect", () => finish(true))
      socket.once("error", () => finish(false))
    })
  return (await tryHost("127.0.0.1")) || (await tryHost("::1"))
}
