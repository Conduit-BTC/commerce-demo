// Shared by the root scripts. They have no packages of their own: nostr-tools
// and @conduit-markets/core are loaded from the seller app's node_modules
// (installed by `bun run setup`), see fromSeller().
import { existsSync, readFileSync } from "node:fs"
import { connect } from "node:net"
import { join, resolve } from "node:path"

export const ROOT = resolve(import.meta.dir, "..")
export const SHOP = join(ROOT, "shop")
export const SELLER = join(ROOT, "seller")

/** The only relay the demo uses. Never a public relay. */
export const LOCAL_RELAY = "ws://127.0.0.1:7777"
export const RELAY_PORT = 7777
export const SHOP_URL = "http://localhost:3000"
export const SELLER_URL = "http://localhost:3001"
export const PORTS = [
  { port: RELAY_PORT, name: "local relay" },
  { port: 3000, name: "shop" },
  { port: 3001, name: "seller app" },
] as const

export const RELAY_DATA = join(ROOT, ".local-relay")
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
