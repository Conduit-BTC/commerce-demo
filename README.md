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
"Send order" (pay later) and the seller confirms payment by hand: in test
mode no payment can go through. An invoice the seller sends in test mode is
a fake one: the shop says it has no valid payment hash and offers no way to
pay or report it. That is expected; use live mode to see those screens. Do
not add a real Lightning address or connect a real wallet in test mode. The
seller app's home page says "Finish setup" (Wallets and Network need
completion): that is expected in the demo, and orders work without them.

[CHECKOUT-PATHS.md](CHECKOUT-PATHS.md) lists every way to check out and pay,
how to reach each one, and whether test mode can show it.

`bun run demo:seed` can be run again at any time: it puts the store back as
it was (products, stock, shipping, profiles). Orders stay.

## Live mode: real payments

The payment screens (paying at checkout, paying an invoice, reports,
retries, expired invoices) need real Lightning payments. Live mode runs the
same two apps with real payments of a few sats, while every order, listing
and profile still stays on a relay on this machine. What leaves the machine:
the payments themselves (through your wallets), Lightning address lookups,
exchange rates and product images.

```sh
bun run dev:live         # shop http://localhost:5173, seller app http://localhost:5174
bun run demo:seed:live   # second terminal: a 21-sat sticker, a 5-cent pin, 2 sats shipping
```

1. **Seller app** (localhost:5174): sign in with the seller key. In
   **Wallets**, add your Lightning address (the shop needs it to offer
   paying at checkout) and, to see invoices confirm themselves, connect a
   receiving wallet (Nostr Wallet Connect).
2. **Shop** (localhost:5173): sign in with the buyer key. In **Wallet**,
   connect a wallet to pay from the shop, or pay invoices from any wallet
   app with the QR code.
3. Order as in test mode, and pick the paths to try from
   [CHECKOUT-PATHS.md](CHECKOUT-PATHS.md).

Keep it safe:

- Enter your Lightning address and wallet connection only in those
  screens. Never put them in a file, an `.env`, a terminal, a chat with an AI
  assistant or a screenshot: a wallet connection can spend from the wallet.
  The apps keep them in this browser's storage for localhost:5173 and 5174.
- Use a wallet made for testing, with a small balance and, where the wallet
  allows it, a small budget for the connection.
- Both apps show a red **LIVE** badge in the header while payments are
  real. Live and test mode have separate stores and browser data.
- When you are done, disconnect the wallets in both apps and revoke the
  connections in your wallet.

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

- **Test keys only; real money only in live mode, a few sats at a time.**
  The demo keys are made on your machine by `bun run setup` and kept in
  `.demo/keys.json`, which git ignores. Never use them anywhere else, and
  never sign in here with a real key.
- **Never a public relay.** `bun run dev` and `bun run dev:live` keep both
  apps on a relay on this machine (`ws://127.0.0.1:7777`, live
  `ws://127.0.0.1:7778`), and the seed scripts publish only there. Do not
  run `bun run dev` inside `shop/` or `seller/`: without `:mock` the apps
  use public relays and real payments.
- Never commit `.env` files, keys or the `.local-relay/` and
  `.local-relay-live/` data (git ignores them).
- **To start over**: stop the apps, run `bun run demo:reset` (deletes both
  relays' data and the demo keys), then `bun run setup`, `bun run dev` and
  `bun run demo:seed`. Sign out in both apps, or clear the site data for
  localhost:3000, 3001, 5173 and 5174: the browser still remembers the old keys (and,
  after live mode, any wallet you did not disconnect).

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
