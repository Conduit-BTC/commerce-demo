// bun run setup: installs both apps from their lockfiles, points each app's
// mock mode at the local relay, and creates this machine's demo keys if they
// are missing. Safe to run again.
import { spawnSync } from "node:child_process"
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs"
import { join } from "node:path"
import {
  DEMO_DIR,
  type DemoKeys,
  KEYS_FILE,
  LOCAL_RELAY,
  SELLER,
  SHOP,
  fail,
  fromSeller,
  hexToBytes,
  readKeys,
} from "./lib"

const MIN_BUN = [1, 3, 5]
const bun = Bun.version.split(".").map((part) => parseInt(part, 10))
const index = MIN_BUN.findIndex((part, i) => bun[i] !== part)
if (index !== -1 && bun[index]! < MIN_BUN[index]!)
  fail(
    `Bun ${Bun.version} is too old; this project needs ${MIN_BUN.join(".")} or newer. Run: bun upgrade`
  )

// 1. Install each app exactly as its committed lockfile says.
for (const app of [SHOP, SELLER]) {
  console.log(`\n== bun install in ${app}`)
  const result = spawnSync("bun", ["install", "--frozen-lockfile"], {
    cwd: app,
    stdio: "inherit",
  })
  if (result.status !== 0) fail(`bun install failed in ${app}`)
}

// 2. This machine's demo keys: made once, kept out of git (.gitignore: .demo).
if (!existsSync(KEYS_FILE)) {
  const { generateSecretKey } = await fromSeller<typeof import("nostr-tools")>(
    "nostr-tools"
  )
  const hex = (bytes: Uint8Array) => Buffer.from(bytes).toString("hex")
  const keys: DemoKeys = {
    note: "Demo keys for this machine's local demo store only. Never use them anywhere else or with real money.",
    seller: hex(generateSecretKey()),
    buyer: hex(generateSecretKey()),
  }
  mkdirSync(DEMO_DIR, { recursive: true, mode: 0o700 })
  writeFileSync(KEYS_FILE, `${JSON.stringify(keys, null, 2)}\n`, {
    mode: 0o600,
  })
  console.log(`\nCreated demo keys: ${KEYS_FILE}`)
} else {
  console.log(`\nDemo keys already exist: ${KEYS_FILE}`)
}
chmodSync(DEMO_DIR, 0o700)
chmodSync(KEYS_FILE, 0o600)
const keys = readKeys()
const { getPublicKey } = await fromSeller<typeof import("nostr-tools")>(
  "nostr-tools"
)
const sellerPubkey = getPublicKey(hexToBytes(keys.seller))

// 3. Mock mode settings (.env.mock.local, gitignored): the local relay in
// both apps; in the shop also the demo seller, so its products are listed.
// Other lines in the file are kept.
function writeMockEnv(app: string, values: Record<string, string>) {
  const path = join(app, ".env.mock.local")
  const kept = existsSync(path)
    ? readFileSync(path, "utf8")
        .split("\n")
        .filter((line) => line.trim())
        .filter((line) => !Object.keys(values).includes(line.split("=")[0]!.trim()))
    : []
  const lines = [
    ...kept,
    ...Object.entries(values).map(([key, value]) => `${key}=${value}`),
  ]
  writeFileSync(path, `${lines.join("\n")}\n`)
  console.log(`Wrote ${path}`)
}
writeMockEnv(SHOP, {
  VITE_E2E_RELAY_URL: LOCAL_RELAY,
  VITE_DEMO_SELLER_PUBKEY: sellerPubkey,
})
writeMockEnv(SELLER, { VITE_E2E_RELAY_URL: LOCAL_RELAY })

console.log(`
Setup done. Next:
  bun run dev          starts the local relay, the shop (http://localhost:3000)
                       and the seller app (http://localhost:3001) in mock mode
  bun run demo:seed    (in a second terminal, while dev runs) fills the demo store
                       and prints the sign-in keys`)
