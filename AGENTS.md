# AGENTS.md: commerce demo

Instructions for a coding assistant working in this repository. It is a
design sandbox: a shop (`shop/`, http://localhost:3000) and its seller app
(`seller/`, http://localhost:3001), running in test mode against a relay on
this machine. The person you work with is changing the look and feel.

## Run and check (from this folder)

| Command              | What it does                                                     |
| -------------------- | ---------------------------------------------------------------- |
| `bun run setup`      | Installs both apps, makes this machine's demo keys. Once.        |
| `bun run dev`        | Local relay, shop and seller app in mock mode. Leave it running. |
| `bun run demo:seed`  | Fills the demo store and prints the sign-in keys.                |
| `bun run check`      | Typechecks and builds both apps. Run it after every change.      |
| `bun run demo:reset` | Deletes the relay data and the demo keys (dev must be stopped).  |

Changes show up in the browser as files are saved; there is no need to
restart `bun run dev`. Saving a config file restarts that app's server by
itself. If `bun run dev` is not running, ask the person to start it (or
start it in the background) rather than starting the apps another way.

## Before changing an app

Read that app's guide first: `shop/AGENTS.md` for the shop,
`seller/AGENTS.md` for the seller app. They say where the theme, brand,
UI kit and pages are, and which files hold payment and order logic that
must not change. Where they disagree with this file, this file wins for
this repository (for example, how to run the apps).

The two apps each have their own copy of the UI kit (`src/ui`). A change
in one does not reach the other; make it in both when the person wants
both to match.

## Rules

- Mock mode and the local relay only. Never run `bun run dev` (without
  `:mock`) inside `shop/` or `seller/`, never change relay settings, and
  never publish anything to a public relay: those apps use real relays and
  real money outside mock mode.
- Only the demo keys from `.demo/keys.json`. Never ask for, paste or use a
  real key, wallet connection string or Lightning address.
- Do not change `@conduit-markets/core` (in `node_modules/`) or the
  versions in `package.json` unless the person asks.
- Keep the `app` block the same in `shop/shop.config.ts` and
  `seller/sell.config.ts`: that is how the two apps recognise each other.
- Never commit keys, `.env` files or `.local-relay/` (git ignores them),
  and do not push or publish unless the person asks.
