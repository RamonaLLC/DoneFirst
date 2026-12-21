# Stripe Payments for DoneFirst

**Sandbox only · USD · 20 December 2026**

The parent can use a Stripe-hosted payment page to fund a chore plan with test funds. Approval records a credit inside DoneFirst. There is no cash transfer to a child. A missed chore can lead to a refund to the original test payment method.

## Run it on this Windows PC

1. In the **DoneFirst sandbox** in Stripe, [roll the secret key](https://docs.stripe.com/keys-best-practices) disclosed during setup and revoke the exposed value. Keep the replacement outside chat and source files.
2. Double-click **Start Stripe Sandbox.cmd** in the extracted DoneFirst folder. Create a [restricted test key](https://docs.stripe.com/keys#manage-your-api-keys) with only the permissions this server needs. Enter the replacement in the masked Windows dialog and choose **Verify and connect**. If you used the separate connection window earlier, the launcher can reuse that saved value. To change it, close the server and run `"Start Stripe Sandbox.cmd" --replace` from Command Prompt in this folder.
3. Keep the console open and visit [the local sandbox](http://127.0.0.1:4351/). Create a test family. The page must say **Stripe sandbox**. This account is separate from the sample family and the practice server.
4. Go to **Paid Chores → Create plan**. Choose a total budget or individually priced tasks. Choose Card, leave repeating payments off, save, and review the USD amount. The button should say **with Stripe test checkout**. In Stripe, confirm the Sandbox label and use only [Stripe’s test data](https://docs.stripe.com/testing). Avoid real names and payment details.
5. On return, check the available balance and History. If Stripe needs more time, use **Check payment**. A dismissed checkout remains open until resumed, stopped or expired. Pending payment cannot fund a chore.
6. Use a different browser profile for **Child device**. Sign in with the same test parent, link a profile and submit an image for the funded chore. In the parent window, approve the photo. Compare available and earned balances. Before testing renewals, bank methods or refunds, connect the signed webhook listener below. For a refund test, leave a separate due-today assignment incomplete until local midnight. Under **Unpaid**, choose **Payout** and confirm. Refunds can be pending.

The Windows launcher checks access to test Checkout Sessions and protects the secret and a separate family-data key with the current Windows user's DPAPI. Keep the private folder separate from the export. In this workspace it is under `work/DoneFirstPrivate`. In an extracted copy it is beside the source folder. Keep this folder if you need the test database again. A restricted test key needs permissions for every operation used, including Checkout Sessions, PaymentIntents, subscriptions, invoices, invoice payments and refunds. Successful key verification alone tests only read access to Checkout Sessions.

The server uses a redirect from an authenticated parent session, so the web page does not require a publishable key. A Stripe login in Codex authorizes development tools. The standalone application needs its own server credential.

## Test signed webhooks locally

Use Command Prompt in the extracted folder. The server needs both a protected API key and a separate webhook signing secret. The local card check can run before the listener is set up. Test event delivery before relying on any balance changes.

1. Run `"Start Stripe Sandbox.cmd" --verify` to check the saved API key. This reads test Checkout Sessions without creating a payment.
2. With [Stripe CLI](https://docs.stripe.com/webhooks#forward-events-to-a-local-endpoint) signed into the **DoneFirst sandbox**, use `stripe listen --all-snapshot --forward-to http://127.0.0.1:4351/api/stripe/webhook` in a private terminal. Leave it running. Never share the signing secret it displays.
3. Stop any previous local DoneFirst sandbox server. In a second terminal run `"Start Stripe Sandbox.cmd" --webhook`. Enter the listener signing secret at the masked prompt. This saves it under your Windows user and starts the server. Repeat if the listener secret changes.
4. Complete a test payment, close the browser before its return if testing unattended handling, and check that Stripe’s listener reports a successful response and DoneFirst records exactly one credit to the budget. Keep the server running. A valid-looking secret alone does not prove delivery.

## Integration plan and review

Stripe’s implementation planner was run through [Stripe MCP](https://docs.stripe.com/mcp) against **DoneFirst sandbox** with live mode off. The selected payment experience is web-hosted Checkout, a parent-defined amount, payment up front and optional renewals. No tax collection was selected for this sandbox. No account-wide settings were changed.

| Area | Implemented | Follow-up |
| --- | --- | --- |
| [Hosted Checkout](https://docs.stripe.com/api/checkout/sessions/create) | Server quotes integer cents from the family’s saved plan, then sets the amount and payment method. The page is Stripe-hosted. Managed Payments and Adaptive Pricing are disabled for this session to preserve the chosen flow and USD ledger. | Test each allowed method and mobile browser on the actual HTTPS deployment. Review tax treatment for each jurisdiction. |
| [Order fulfillment](https://docs.stripe.com/checkout/fulfillment) | The parent signs in. The server persists the pending operation and retries with the same idempotency key. Funding requires matching family, session, revision, amount, currency, mode and successful provider status. | Monitor stalled operations. Unknown outcomes older than 23 hours require manual review to avoid starting a duplicate. |
| [Webhooks](https://docs.stripe.com/webhooks) | The endpoint authenticates unmodified bytes, rejects stale or live events, queues event IDs in SQLite and fetches current provider state. The worker checks queued events every 10 seconds and outstanding operations every five minutes while running. | Connect an HTTPS endpoint and test Stripe delivery. Before production, adopt the maintained SDK verification helper, implement atomic event completion and move from one process to a durable job system before scaling. |
| [Monthly subscriptions](https://docs.stripe.com/billing/subscriptions/webhooks) | Optional monthly test subscription. The server checks all [paid invoices](https://docs.stripe.com/api/invoices/list) for that subscription. Each invoice funds a cycle once. If collection crosses into a later month, the payment belongs to the original billing month and expired chores go to Unpaid. An active checkout prevents editing its underlying plan. Stop test billing before changing terms. | Test [customer portal](https://docs.stripe.com/customer-management) payment-method changes, cancellations and recovery. Test multiple renewals with Stripe test clocks and failed or delayed collection. |
| [Refunds](https://docs.stripe.com/refunds) | A confirmed parent request groups missed items by payment. Resumable jobs use the original payment reference and stable operation keys. Items close only after refund confirmation. | A $6 partial refund was verified in the sandbox. Exercise bank failures and refund reversals. Reconcile operator-issued refunds, returns, disputes and negative balances. |

## Connect a staging site

Use the server settings in [BUILD.md](BUILD.md). The direct REST client pins Stripe API version `2026-12-16.endive`. An HTTPS-hosted sandbox fails startup without a configured signing secret. Configure the test webhook endpoint at `https://YOUR-HOST/api/stripe/webhook` and store the endpoint-specific signing secret as `STRIPE_WEBHOOK_SECRET`. Use snapshot events for completed, expired, asynchronously successful and failed Checkout Sessions, paid or failed invoices, updated and deleted subscriptions and created, updated or failed refunds. The local loopback address alone cannot receive public webhooks.

## Real-money decision

Do not simply replace a test key with a live key. The current server rejects live keys. Stripe [lists peer-to-peer money transmission as prohibited](https://stripe.com/legal/restricted-businesses). A successful test payment does not authorize holding family funds or paying children. Obtain written review of the exact fund flow and use a provider authorized for the intended countries, custody model, guardians and recipients. Until that is resolved, keep family earnings as non-redeemable test credits. An alternative release scope is a chore tracker in which the parent records allowances they pay outside the app.
