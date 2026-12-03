# Commerce demo

A shop and its seller app, running on your own computer in test mode, for
working on their design. Nothing here is real: no money moves, and the two
apps send and read everything through a small relay on your machine (product
images and exchange rates still load from the internet).

- `shop/`: the shop buyers use, on http://localhost:3000
- `seller/`: the seller app a store owner uses, on http://localhost:3001

Both are made from the core-commerce templates. The commerce logic (orders,
payments, relays) is in the npm package `@conduit-markets/core`; the screens
and the UI kit are in this repository and yours to change.

## What you need

- macOS or Linux (on Windows, use WSL).
- [Bun](https://bun.sh) 1.3.5 or newer. Install it with
  `curl -fsSL https://bun.sh/install | bash`; check with `bun --version`.
  Node.js is not needed.
- git.

## Quick start

```sh
git clone https://github.com/Conduit-BTC/commerce-demo.git
cd commerce-demo
bun run setup    # installs both apps, makes this machine's demo keys
bun run dev      # starts the local relay, the shop and the seller app
```

Leave `bun run dev` running. In a second terminal, in the same folder:

```sh
bun run demo:seed
```

This fills the demo store (a seller, "Demo Seller", with two products and
shipping rates) and prints the links and two sign-in keys: one for the buyer,
one for the seller. Open http://localhost:3000 (the shop) and
http://localhost:3001 (the seller app). Both show a MOCK badge.

Ctrl-C in the first terminal stops everything.

### Try an order

1. **Shop** (localhost:3000): Sign In, paste the buyer key (`nsec1...`),
   Sign in. The header shows "Demo Buyer".
2. Open **Demo Mug**, press **Add 1 to cart**, open the cart (top right)
   and press **Order**. Fill in a US address (for example 500 Local Relay
   St, Austin, TX 78701) and an email, then press **Send order**. The demo
   ships to US addresses only.
3. **Seller app** (localhost:3001): paste the seller key to sign in, open
   **Orders**: the order from Demo Buyer is there. Press **Accept order**,
   then **Confirm payment received** (and confirm), fill in a tracking code
   and carrier, press **Send shipping update**, then **Mark delivered**.
4. Back in the shop, **Orders** shows each step as it happens.

The demo seller has no Lightning address on purpose, so the shop offers
"Send order" (pay later) and the seller confirms payment by hand. Do not add
a real Lightning address or connect a real wallet. The seller app's home
page says "Finish setup" (Wallets and Network need completion): that is
expected in the demo, and orders work without them.

`bun run demo:seed` can be run again at any time: it puts the store back as
it was (products, stock, shipping, profiles). Orders stay.

## Where the design lives

Each app is its own project with **its own copy of the UI kit**: a change in
`shop/src/ui` does not change `seller/src/ui`, and the other way round.

| What                         | Shop                                                        | Seller app                                                      |
| ---------------------------- | ----------------------------------------------------------- | --------------------------------------------------------------- |
| Store name, brand settings   | `shop/shop.config.ts` (`app`, `brand`)                      | `seller/sell.config.ts` (`app`, `brand`)                        |
| Colours and themes           | `shop/src/ui/styles/theme.css`                              | `seller/src/ui/styles/theme.css`                                |
| Fonts                        | `shop/src/ui/styles/typography.css`                         | `seller/src/ui/styles/typography.css`                           |
| Tailwind                     | `shop/tailwind.config.js`, `shop/src/ui/tailwind.preset.js` | `seller/tailwind.config.js`, `seller/src/ui/tailwind.preset.js` |
| UI kit (buttons, cards, ...) | `shop/src/ui/components`                                    | `seller/src/ui/components`                                      |
| App components               | `shop/src/components`                                       | `seller/src/components`                                         |
| Pages                        | `shop/src/routes`                                           | `seller/src/routes`                                             |
| Logo, icons                  | `shop/public`                                               | `seller/public`                                                 |

`shop/AGENTS.md` and `seller/AGENTS.md` are the full guides: where every
piece of branding lives, recipes, and the rules (which screens hold payment
logic that must not change). Changes show up in the browser as you save.
Keep the `app` block the same in both config files: that is how the two apps
recognise each other.

To check your changes, run `bun run check` in this folder: it typechecks and
builds both apps (with Bun, so the Node.js version does not matter).

## Experimenting

- Try each idea on its own git branch (`git switch -c try-dark-header`), so
  you can keep it, compare it or throw it away.
- To throw away every change since the last commit: `git restore .` and
  `git clean -fd`. Your demo keys, settings and store data stay (git ignores
  them).
- Adding or removing a page in `src/routes` also changes
  `src/routeTree.gen.ts`; it is generated, and goes in the same commit.
- Saving a config file (`shop.config.ts`, `sell.config.ts`,
  `vite.config.ts`) restarts that app's server; the page reloads by itself
  in a second or two. If an app stops answering, press Ctrl-C and run
  `bun run dev` again: nothing is lost.
- Coding with an AI assistant: `AGENTS.md` (and `CLAUDE.md`, for Claude
  Code) tells it the rules of this repository.

## Rules

- **Test keys only, never real money.** The demo keys are made on your
  machine by `bun run setup` and kept in `.demo/keys.json`, which git
  ignores. Never use them anywhere else, and never sign in here with a real
  key or wallet.
- **Never a public relay.** `bun run dev` runs both apps in mock mode
  against the local relay on `ws://127.0.0.1:7777`, and `bun run demo:seed`
  publishes only there. Do not run `bun run dev` inside `shop/` or
  `seller/`: without `:mock` the apps use public relays and real payments.
- Never commit `.env` files, keys or the `.local-relay/` data (git ignores
  them).
- **To start over**: stop `bun run dev`, run `bun run demo:reset` (deletes
  the relay data and the demo keys), then `bun run setup`, `bun run dev` and
  `bun run demo:seed`. Sign out in both apps, or clear the site data for
  localhost:3000 and localhost:3001: the browser still remembers the old keys.

## Updating core later

```sh
cd shop && bun add @conduit-markets/core@<version> && bun run check
cd ../seller && bun add @conduit-markets/core@<version> && bun run check
```

Commit both `bun.lock` files with the change.

## Set it up with Claude Code

Paste this into Claude Code, in the folder where you keep projects:

```text
Set up the commerce-demo project for me, locally, in test mode only.
1. Clone https://github.com/Conduit-BTC/commerce-demo and cd into it (skip
   the clone if it is already here).
2. Check that `bun --version` is 1.3.5 or newer. If Bun is missing or older,
   stop and tell me how to install it (https://bun.sh).
3. Run `bun run setup`.
4. Start `bun run dev` in the background and wait until
   http://localhost:3000 and http://localhost:3001 both respond.
5. Run `bun run demo:seed`.
6. Check that both pages respond. If you can drive a browser, open
   http://localhost:3000 and confirm "Demo Mug" is listed; if not, say so.
7. Tell me the two URLs and the buyer and seller sign-in keys that
   demo:seed printed.
Rules: use only the local relay ws://127.0.0.1:7777 (never change relay
settings or publish anywhere else), only the demo keys (no real keys or
wallets), keep the apps in mock mode, and do not commit, push or publish
anything. Leave `bun run dev` running when you are done.
```

## License

MIT, see [LICENSE](LICENSE).
