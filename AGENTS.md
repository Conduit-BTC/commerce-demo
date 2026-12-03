# AGENTS.md: commerce demo

Instructions for a coding assistant working in this repository. It is a
design sandbox: a shop (`shop/`) and its seller app (`seller/`), running
against a relay on this machine. The person you work with is changing the
look and feel, including the cart, checkout and order screens.

## Run and check (from this folder)

| Command                  | What it does                                                               |
| ------------------------ | -------------------------------------------------------------------------- |
| `bun run setup`          | Installs both apps, makes this machine's demo keys. Once.                  |
| `bun run dev`            | Test mode: relay, shop (3000) and seller app (3001). No money moves.       |
| `bun run demo:seed`      | Fills the test store and prints the sign-in keys.                          |
| `bun run dev:live`       | Live mode: real Lightning payments; relay, shop (5173), seller app (5174). |
| `bun run demo:seed:live` | Fills the live store (items of a few sats).                                |
| `bun run check`          | Typechecks and builds both apps. Run it after every change.                |
| `bun run demo:reset`     | Deletes both relays' data and the demo keys (stop the apps first).         |

Test mode is the default; use it for anything that does not need a real
payment. Changes show up in the browser as files are saved; there is no need
to restart. Saving a config file restarts that app's server by itself. If
the apps are not running, ask the person to start them (or start
`bun run dev` in the background) rather than starting the apps another way.
Never start live mode yourself: the person starts it when they want to pay.

`CHECKOUT-PATHS.md` lists every checkout and payment path, how to reach
each, and which mode can show it.

## Before changing an app

Read that app's guide first: `shop/AGENTS.md` for the shop,
`seller/AGENTS.md` for the seller app. They say where the theme, brand,
UI kit and pages are, and which files hold payment and order logic that
must not change. Where they disagree with this file, this file wins for
this repository (for example, how to run the apps).

The two apps each have their own copy of the UI kit (`src/ui`). A change
in one does not reach the other; make it in both when the person wants
both to match.

## Cart, checkout and order screens

The screens are `shop/src/routes/cart.tsx`, `shop/src/routes/checkout.tsx`,
`shop/src/routes/orders.tsx`, `seller/src/routes/orders.tsx` and the
components they use (`shop/src/components`, `seller/src/components`).

You may change, on these screens:

- layout, spacing, colours, and the visual order of sections and steps
  (for example splitting checkout into steps, or moving the order summary);
- wording: titles, labels, help text, buttons, confirmations;
- forms: grouping, layout, labels, placeholders, help and how validation
  messages are shown;
- loading, empty and error states, and what is shown from the core hooks'
  results;
- new presentational components.

You must not change:

- `@conduit-markets/core` (in `node_modules/`), or its version;
- how orders and payments are built or sent: which core hooks a screen
  uses, their order, and that they run on every render (never conditionally;
  a screen split into steps keeps them in the page component); every send,
  pay, report, retry, invoice and confirm still goes through the same core
  action with the same inputs, started by the person's press (`placeOrder`,
  `payNow`, the orders hooks' `run` actions, the seller's mutations and
  confirm actions), and the confirmation dialogs stay in front of confirm
  payment, cancel and reopen;
- prices, totals, currency conversion and shipping: show the values core
  gives (formatting them is fine), never compute, round differently or
  replace them, and never change how the shipping option or its price is
  chosen;
- payment status: nothing may mark an order paid except core's actions;
- the protocol: events, tags, relays and keys.

The apps' own guides spell out the details for each screen (hook order,
the payment lock, the delivery form's field ids). If a request needs any
of the "must not" list, stop and say so.

## Rules

- Relays on this machine only. Both modes keep every order, listing and
  profile on the local relay (test 7777, live 7778). Never run
  `bun run dev` inside `shop/` or `seller/`, never change relay settings,
  and never publish anything to a public relay.
- Only the demo keys from `.demo/keys.json`. Never ask for, read, paste,
  store or log a real key or a wallet connection string
  (`nostr+walletconnect://...`; it can spend from the wallet). In live mode
  the person enters their Lightning address and wallet connection in the
  apps' own screens; never put them in a file, `.env`, a command, a test,
  a log, a note or a screenshot.
- Never pay, and never press a pay, confirm or invoice button in live mode,
  unless the person asks for that one payment.
- Keep the `app` block the same in `shop/shop.config.ts` and
  `seller/sell.config.ts`: that is how the two apps recognise each other.
- Never commit keys, `.env` files or relay data (git ignores them), and do
  not push or publish unless the person asks.
