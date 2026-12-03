// bun run demo:reset: deletes both local relays' data (test and live) and
// this machine's demo keys, so the next `bun run setup` + `bun run demo:seed`
// starts a new demo store. Stops nothing, and refuses to run while a demo
// relay is running: a running relay writes new events into its data folder
// and does not recreate it.
import { existsSync, rmSync } from "node:fs"
import { join } from "node:path"
import { ALL_RELAY_DATA, ALL_RELAY_PORTS, DEMO_DIR, SELLER, SHOP, fail, portInUse } from "./lib"

const running: number[] = []
for (const port of ALL_RELAY_PORTS) if (await portInUse(port)) running.push(port)
if (running.length)
  fail(
    `Not resetting: a demo relay is still running on port ${running.join(" and ")}\n` +
      "(`bun run dev` or `bun run dev:live`). Stop it (Ctrl-C), then run `bun run demo:reset` again."
  )

const targets = [
  ...ALL_RELAY_DATA.map((path) => ({ path, what: "local relay data" })),
  // Left by `bun run relay` inside an app, if you ran one there.
  { path: join(SHOP, ".local-relay"), what: "local relay data (shop)" },
  { path: join(SELLER, ".local-relay"), what: "local relay data (seller app)" },
  { path: DEMO_DIR, what: "demo keys" },
]
for (const { path, what } of targets) {
  if (!existsSync(path)) continue
  rmSync(path, { recursive: true, force: true })
  console.log(`Deleted ${what}: ${path}`)
}
console.log("\nThe demo store and its keys are gone from this machine.")
console.log(`
To start over:
  bun run setup        new demo keys
  bun run dev
  bun run demo:seed    (second terminal) the new store and its sign-in keys
In the browser, sign out of the shop and the seller app (or clear the site
data for localhost:3000, 3001, 5173 and 5174): they still remember the old
keys. After live mode, also disconnect any wallet you connected there.`)
