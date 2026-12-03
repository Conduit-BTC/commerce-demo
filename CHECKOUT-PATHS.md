# Checkout paths

Every way a buyer can check out and pay, and every way the seller can get
paid, in this shop and seller app, and how to reach each one here.

- **Test mode** (`bun run dev`, shop on 3000, seller app on 3001): no money
  moves. Payments are faked, and a fake payment can never finish: an order
  becomes paid only when the seller presses **Confirm payment received**.
  Good for the order screens, forms and states before and after payment.
- **Live mode** (`bun run dev:live`, shop on 5173, seller app on 5174): real
  Lightning payments of a few sats, with every order still on a relay on
  this machine. Needed for every payment screen. See "Live mode" in the
  README for the setup.

The screens: the cart is `shop/src/routes/cart.tsx` (and the cart panel,
`shop/src/components/MarketCartHud.tsx`), checkout is
`shop/src/routes/checkout.tsx`, the buyer's orders are
`shop/src/routes/orders.tsx` (with `shop/src/components/ExternalWalletPanel.tsx`
for paying an invoice from another wallet), and the seller's orders are
`seller/src/routes/orders.tsx`. Wallets: `shop/src/routes/wallet.tsx` and
`seller/src/routes/wallet.tsx`.

## Ordering and paying

| Path                                        | How to get there                                                                                                                                                                                        | Test mode                                                                                  | Live mode                                   |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ------------------------------------------- |
| **Send order** (pay later)                  | Signed in: cart, Order, fill in the address, **Send order**. The only checkout the demo seller offers until it has a Lightning address.                                                                 | Yes                                                                                        | Yes                                         |
| Seller sends an invoice                     | Seller app, Orders: **Accept order**, then choose where the invoice comes from: **My receiving wallet**, the Lightning address, a browser wallet, the older wallet connection, or **paste** an invoice. | Partly: a fake invoice is sent (a pasted one must be a test-network `lnbcrt…` invoice)     | Yes                                         |
| Buyer pays that invoice **with a wallet**   | Shop, Orders, the order: **Pay with wallet** (a wallet connected in the shop, or a browser wallet).                                                                                                     | No: the fake invoice cannot be paid                                                        | Yes                                         |
| Buyer pays that invoice **from any wallet** | Shop, Orders, the order: QR code or copy, pay it in another wallet, then **Report payment to merchant**.                                                                                                | No (a pasted test invoice can be shown and reported, not paid)                             | Yes                                         |
| **Pay now**, with a connected wallet        | Checkout: choose the wallet under Pay with, then hold the pay button. Needs the seller's Lightning address.                                                                                             | No: not offered to the demo seller; with an address added it fails after the order is sent | Yes                                         |
| Pay now, with a browser wallet (WebLN)      | As above, choosing the browser wallet (an extension such as Alby).                                                                                                                                      | No                                                                                         | Yes, with the extension                     |
| Pay now, from any wallet                    | As above with no wallet: the order is sent and an invoice shown (QR, copy); pay it elsewhere, then **Report payment to merchant** on the order.                                                         | No                                                                                         | Yes                                         |
| Pay now as a **public zap**                 | Checkout: choose **Public zap as shopper** before paying. Needs a Lightning address that supports Nostr zaps.                                                                                           | No                                                                                         | Partly: confirmed by proof or report, below |
| **Zap out** from the cart panel             | Cart panel: arm the zap-out, which opens checkout and pays at once. Needs a ready connected wallet.                                                                                                     | No                                                                                         | Yes                                         |
| **Guest checkout**                          | Signed out: checkout with an email instead of signing in. Always pay now, from any wallet, then report.                                                                                                 | No                                                                                         | Yes                                         |
| **Low stock: seller confirms first**        | Set `inventory.lowStockBuffer` above 0 in `shop/shop.config.ts`; a purchase that would leave fewer units shows "Few left: the seller confirms this order first." and only Send order. Signed in only.   | Yes                                                                                        | Yes                                         |
| Cart with several sellers                   | Products from two sellers in the cart: one checkout per seller.                                                                                                                                         | Yes, with a second seller                                                                  | Yes, with a second seller                   |

## When something goes wrong

| Path                                               | How to get there                                                                                                                      | Test mode                 | Live mode                     |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- | ----------------------------- |
| **Retry saved order / Discard** (no relay took it) | The relay refuses or is unreachable when the order is sent. Hard to cause here: `bun run dev` stops the relay and both apps together. | Rare                      | Rare                          |
| **Finish order recovery**                          | A checkout interrupted while the order is being sent (the tab closed); Orders offers to finish it.                                    | Yes                       | Yes                           |
| **Try payment again / Continue payment**           | Orders, an order whose payment did not go through (wallet empty or refused).                                                          | Shown, fails the same way | Yes                           |
| **Updated Lightning address**                      | Change the seller's address after an order, then retry: "Use updated address and retry".                                              | Shown, fails the same way | Yes                           |
| **Expired invoice: Get a new invoice**             | Pay now from any wallet, and let the invoice expire unpaid.                                                                           | No                        | Yes (wait for the expiry)     |
| **Report payment for an earlier invoice**          | After a new invoice, report one paid before it expired.                                                                               | No                        | Yes                           |
| **Unclear payment**                                | The wallet fails or times out after getting the invoice: "Check your wallet before trying another payment path."                      | No                        | Yes, hard to cause on purpose |
| **Resend receipt**                                 | Orders, a paid order whose proof did not reach the seller.                                                                            | No                        | Yes, rare                     |

## How the seller gets paid

- **Automatically** only for an invoice created on Orders with **My
  receiving wallet**, while the seller app is open in the same browser: it
  checks the wallet and marks the order paid.
- **By hand** for everything else, every pay-now order included: the
  seller checks their wallet and presses **Confirm payment** (after the
  buyer's payment proof or report arrives) or **Confirm payment received**
  (on an accepted order, before any invoice).
- **Cancel, decline, reopen**: seller app, Orders. There is no refund
  payment and no buyer cancel.

On this machine's relay, a public zap's receipt never arrives (the Lightning
address provider cannot reach it), so a public zap is confirmed like the
others: by the wallet's proof or the buyer's report, then the seller's
confirmation.
