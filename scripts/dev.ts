// bun run dev: starts the local relay (ws://127.0.0.1:7777), the shop
// (http://localhost:3000) and the seller app (http://localhost:3001), with
// test payments (no money moves), and prefixed output. Ctrl-C stops all
// three; so does any one of them exiting. Refuses to start while one of the
// ports is busy.
//
// bun run dev:live (DEMO_LIVE=1): the same with real Lightning payments, on
// its own relay (ws://127.0.0.1:7778) and ports (shop 3002, seller app 3003).
//
// Both run the apps in Vite's mock mode, which is what keeps every Nostr read
// and write on the one local relay (VITE_E2E_RELAY_URL; core and the apps'
// vite.config.ts refuse anything but a loopback relay there). The payment
// mode is separate: VITE_LIGHTNING_NETWORK, "mock" or "mainnet", set here
// for both apps, so a value left in a .env file cannot change it.
import { type ChildProcess, spawn } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { createInterface } from "node:readline"
import {
  LIVE,
  LOCAL_RELAY,
  PORTS,
  RELAY_DATA,
  RELAY_PORT,
  ROOT,
  SELLER,
  SELLER_PORT,
  SELLER_URL,
  SHOP,
  SHOP_PORT,
  SHOP_URL,
  fail,
  portInUse,
  redactSecrets,
} from "./lib"

for (const app of [SHOP, SELLER]) {
  const env = join(app, ".env.mock.local")
  if (
    !existsSync(join(app, "node_modules")) ||
    !existsSync(env) ||
    !readFileSync(env, "utf8").includes("VITE_E2E_RELAY_URL=ws://127.0.0.1:")
  )
    fail(`${app} is not set up for the demo. Run: bun run setup`)
}

const busy: string[] = []
for (const { port, name } of PORTS)
  if (await portInUse(port)) busy.push(`${port} (${name})`)
if (busy.length)
  fail(
    `Not starting: ${busy.length > 1 ? "ports" : "port"} ${busy.join(", ")} ${busy.length > 1 ? "are" : "is"} already in use.\n` +
      `Is the demo already running in another terminal? Stop it (Ctrl-C) or\n` +
      `whatever else uses the port, then try again.`
  )

const color = process.stdout.isTTY
  ? (code: number, text: string) => `\x1b[${code}m${text}\x1b[0m`
  : (_code: number, text: string) => text

// `bun --bun` runs Vite on Bun, so an old Node.js on the machine does not
// matter. Each service gets its own process group (detached), so stopping
// one stops everything it started.
// The payment mode and the relay, for both apps. Process variables take
// precedence over the .env files.
const appEnv = {
  VITE_E2E_RELAY_URL: LOCAL_RELAY,
  VITE_LIGHTNING_NETWORK: LIVE ? "mainnet" : "mock",
}
const services = [
  {
    name: "relay",
    tint: 35,
    cwd: ROOT,
    command: ["bun", join(SHOP, "scripts/local-relay.ts")],
    env: {
      RELAY_HOST: "127.0.0.1",
      RELAY_PORT: String(RELAY_PORT),
      RELAY_DATA_DIR: RELAY_DATA,
    },
  },
  {
    name: "shop",
    tint: 36,
    cwd: SHOP,
    command: ["bun", "--bun", "run", "dev:mock", "--strictPort", "--port", String(SHOP_PORT)],
    env: appEnv,
  },
  {
    name: "seller",
    tint: 33,
    cwd: SELLER,
    command: ["bun", "--bun", "run", "dev:mock", "--strictPort", "--port", String(SELLER_PORT)],
    env: appEnv,
  },
]
const width = Math.max(...services.map((service) => service.name.length))

const running: Array<{ name: string; child: ChildProcess; exited: Promise<void> }> = []
// Each service says when it is up ("ready in" from Vite, "listening on" from
// the relay). Nothing connects to a port before that: Vite checks that its
// port is free by opening and closing a test server, and a connection held
// open in that moment keeps Vite from ever starting.
const ready = new Set<string>()
let stopping = false

async function stopAll(exitCode: number): Promise<never> {
  if (!stopping) {
    stopping = true
    console.log("\nStopping the relay, the shop and the seller app...")
    const signalAll = (signal: NodeJS.Signals) => {
      for (const { child } of running)
        if (child.exitCode === null && child.signalCode === null)
          try {
            process.kill(-child.pid!, signal)
          } catch {
            // Already gone.
          }
    }
    signalAll("SIGTERM")
    const timeout = new Promise((done) => setTimeout(done, 5000))
    await Promise.race([Promise.all(running.map((r) => r.exited)), timeout])
    signalAll("SIGKILL")
    console.log("Stopped.")
    process.exit(exitCode)
  }
  return new Promise<never>(() => {})
}

for (const service of services) {
  const prefix = color(service.tint, `[${service.name.padEnd(width)}]`)
  const child = spawn(service.command[0]!, service.command.slice(1), {
    cwd: service.cwd,
    env: { ...process.env, ...service.env },
    stdio: ["ignore", "pipe", "pipe"],
    detached: true,
  })
  for (const stream of [child.stdout!, child.stderr!])
    createInterface({ input: stream }).on("line", (line) => {
      if (/ready in|listening on/i.test(line)) ready.add(service.name)
      console.log(`${prefix} ${redactSecrets(line)}`)
    })
  const exited = new Promise<void>((done) =>
    child.once("exit", (code, signal) => {
      if (!stopping) {
        console.log(
          `${prefix} exited (${signal ?? `code ${code}`}); stopping the others.`
        )
        void stopAll(code || 1)
      }
      done()
    })
  )
  child.once("error", (error) => {
    console.log(`${prefix} could not start: ${error.message}`)
    void stopAll(1)
  })
  running.push({ name: service.name, child, exited })
}

for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const)
  process.on(signal, () => void stopAll(0))

// Say when everything answers.
const started = Date.now()
while (!stopping) {
  const answers = async (url: string) =>
    fetch(url, { signal: AbortSignal.timeout(5000) }).then(
      (response) => response.ok,
      () => false
    )
  if (
    services.every((service) => ready.has(service.name)) &&
    (await portInUse(RELAY_PORT)) &&
    (await answers(SHOP_URL)) &&
    (await answers(SELLER_URL))
  ) {
    const data = LIVE ? ".local-relay-live/" : ".local-relay/"
    console.log(
      color(
        LIVE ? 31 : 32,
        [
          "",
          LIVE
            ? "Ready. LIVE: real Lightning payments, real money. Orders stay on the local relay."
            : "Ready (test mode: no money moves, local relay only):",
          `  Shop        ${SHOP_URL}`,
          `  Seller app  ${SELLER_URL}`,
          `  Relay       ${LOCAL_RELAY} (data in ${data})`,
          LIVE
            ? "First time? In a second terminal: bun run demo:seed:live"
            : "First time? In a second terminal: bun run demo:seed",
          ...(LIVE
            ? [
                "Enter your Lightning address and wallet connection only in the apps' own",
                "screens, never in a file, a terminal or a chat. Use small amounts.",
              ]
            : []),
          "Ctrl-C stops all three.",
          "",
        ].join("\n")
      )
    )
    break
  }
  if (Date.now() - started > 120_000) {
    console.log("Still not answering after 2 minutes; see the output above.")
    break
  }
  await new Promise((done) => setTimeout(done, 1000))
}
