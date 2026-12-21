# DoneFirst 0.4 test report

> Historical results only. Version 0.5 and its Wi-Fi connection have not been tested.

**20 December 2026 · Private testing only**

The connected family web app passed the automated test suite and a Stripe-hosted test payment with chore approval. The Android preview runs offline. The app is not ready for public release or real money.

## Connected phone beta

[Open the private beta](https://donefirst-family-beta-qd3pb0g.bladedzebra1024.chatgpt.site) · [Phone setup](BETA.md)

**54 automated checks passed** across [48 core and service tests](TEST-RESULTS.txt) and [six hosted-build tests](BETA-RESULTS.txt). The hosted beta has separate storage and uses practice credits only. The Stripe exercises below used the Windows backend.

| Check | Observed result |
| --- | --- |
| Private deployment | HTTPS publication succeeded. Access review showed one allowed account and no external visitors. A signed-out request returned 401. The browser showed Continue with ChatGPT. |
| Hosted storage | A platform-authorized diagnostic wrote an isolated record, read it, replaced it conditionally, verified the replacement and removed it. The request returned 200. No family was created on the owner’s behalf. |
| Two browser sessions | On a local copy of the worker, parent and child signed in separately at phone widths of 390 and 360 pixels. A parent note appeared on entry. A math rule locked Puzzle game. The child scored 5/5 and both screens showed Open. The parent saw an unlock alert. |
| Beta integration | Automated worker checks used simulated storage for role isolation, concurrent notes, new app approval, usage, photo review, single crediting, recovery, revocation, deletion and the storage probe. |
| QR and guide | The generated image decoded to the exact deployed URL. The QR display and Check connection control worked on a 360-pixel local browser screen. |
| Still open | The owner’s actual sign-in and family session on the hosted address, physical phone browsers, background behavior, native enforcement and native notification delivery need device testing. |

## Android beta 0.4

- The 10 added ledger tests cover minute-level cutoffs, pending photos, resubmissions, daily payouts, separate weekly and fortnightly dates, monthly scheduling, leap years, missed syncs, authorization, canceled work, protected earnings, and fixed or custom plan totals.
- A two-session worker integration test used a controlled clock, approved one on-time proof after the cutoff, canceled a separate assignment and verified one payout receipt on both sessions. The child never received the bank destination.
- A local 360-pixel browser walkthrough saved a monthly bank payout on day 31, funded two $8 practice chores with 5:45 PM and midnight cutoffs, and canceled the latter. The $8 Unpaid amount survived reloading.
- Both Android APKs compiled and passed v3 signature checks. Android reported deprecated API use during compilation. The PC launcher self-test linked a parent HTTP session to a simulated Android client on the certificate-verified HTTPS endpoint, read the device policy, configured a payout, and submitted and approved a sample proof. It used no physical phone.
- Android hardware installation, USB forwarding on the phone, app control, background service behavior, notification delivery and actual money transfers remain unverified. Real payout accounts are disabled.

## Earlier Windows and offline preview checks

| Check | Result | Evidence |
| --- | --- | --- |
| Automated tests | 38 passed, 0 failed, 0 skipped | Node.js 24.24.0 on Windows. Includes temporary SQLite databases, server restarts, API clients with different privileges and simulated provider responses. |
| Connected browser | Passed | A test parent created a $100 plan with 20 occurrences. Reload showed 20 separate $5 assignments. A linked child received the parent’s note on opening the app. |
| Stripe test checkout | Passed with Stripe MCP | DoneFirst’s Add Funds button started a one-time $16 USD Checkout Session. Stripe showed sandbox mode and no recurring charge. A public test card completed checkout. Stripe changed from open and unpaid to complete and paid. The parent history retained $16 funded after reload. |
| Photo and credit | Passed in the connected browser | The test child attached a non-personal image. Earned credit stayed at $0 in review. The parent could see the image and approve it. Reload showed one paid item, $16 funded, $16 earned. No real transfer occurred. |
| Subscription and refund | Passed with Stripe MCP | Stripe billed a separate $16 sandbox subscription. The backend recorded the paid invoice and canceled the subscription. A synthetic photo approval earned $10. Advancing only the test server’s clock by a day locked the other $6. Stripe returned that amount to the test card. A second refund request was rejected. A separate Stripe lookup confirmed canceled status and one successful $6 refund. |
| Recovery after downtime | Passed with controlled test data | The service reads every page of paid invoices for the subscription. The tests cover three months, a late settlement, a restarted server and repeat delivery. Wrong subscription IDs, incomplete pages and repeated cursors do not add credit. The updated invoice parser also passed a replay of the anonymized Stripe test invoice. |
| Packaging | Passed | Both Windows launchers located the required runtime from a minimal Windows path. Android Java compiled, resources linked, and the offline APK signature verified under v3. The compiler reported deprecated API use. |
| Phones and public infrastructure | Open | The Windows service has no verified external webhook delivery or native HTTPS endpoint. Physical devices, signed iOS builds and store submissions remain open. |

The Stripe exercises used temporary adapters with sandbox OAuth credentials. The one-time test drove the actual DoneFirst web screens, account API and ledger. The subscription test used the account and billing APIs plus Stripe's hosted form. The test families were discarded. The two Stripe test payments and one partial refund remain in the sandbox. No real funds moved. The Windows server still needs a fresh restricted test key and verification of the signed webhook connection. The key disclosed in chat was not used.

## Coverage and limits

- **Family Management** covers multiple children, child-specific data, device enrollment and revocation, notes, portraits, password recovery and account deletion. One-time recovery codes invalidate earlier codes. Deletion blocks while a checkout or refund remains pending.
- **App Access** covers overlapping app groups, separate photo decisions, schedules, the 30-minute early window, threshold lock, daily reset, skips, install review and notification preferences. Tests use simulated device reports and a test notification receiver. They do not certify OS enforcement or push delivery.
- **Education** covers mixed subjects, new questions on retry, hints for children under 13, grading and 14 ten-question sets per subject for representative ages and difficulties. Curriculum suitability requires educational review. The 14-day job refreshes geography and earthquake facts only.
- **Paid Chores** covers even splits, individual rates, rounding, repeat dates, proofs, one-time credits and locked unpaid amounts. On-time submissions remain reviewable after midnight. A late rejection moves the amount to Unpaid.
- **Provider simulations** cover delayed bank settlement, recurring invoice credits, cancellation, signed events, duplicate and early webhooks, request failures, a lost response across restart, partial refunds and duplicate prevention. One-time card funding, the initial subscription invoice, cancellation and a partial refund were also tested through Stripe. No actual bank debit, unattended renewal or external webhook delivery was tested.

## Before a family pilot

1. Roll the disclosed key, run [the standalone sandbox setup](STRIPE.md), and repeat checkout, cancellation, delayed bank settlement, renewal, failure and refund tests. Verify signed webhook delivery and reconciliation on a private HTTPS deployment.
2. Use synthetic data until consent, age handling, storage, retention, deletion and backups have been reviewed. Keep the service invitation-only. Exercise email verification, recovery, support and audit procedures. Review [FTC children’s privacy guidance](https://www.ftc.gov/business-guidance/privacy-security/childrens-privacy).
3. Build the connected targets against a private HTTPS hostname. The checked-in host is intentionally invalid. Follow [mobile setup](BUILD.md). Use a dedicated managed Android test phone for suspension. Apple testing requires Xcode, signing, Family Controls and separate authorization. Test the parent and child on different devices.
4. In a running game, assign a rule, then verify actual blocking and the parent’s device status. Repeat at the exact threshold and midnight with the screen on and the phone sleeping. Exercise time-zone changes, reboot, revoked permissions and loss of network. Confirm the warning opens the correct task, a pass at 30 minutes early prevents blocking, and a failed test gives new questions.
5. Confirm trusted contacts and OS emergency access using safe, non-emergency test procedures. Never place an emergency call as a test. Carrier texts, incoming calls and full-device lock are unsupported. iOS cannot report arbitrary app installations through this build. Do not market these controls as available.
6. Resolve provider eligibility for funds and minors, child privacy, security review, store policies, accessibility, signing, monitoring, incident handling and deletion requests before public release.

## Reproduce the automated checks

From the extracted DoneFirst folder with Node.js 24, run the following commands. Use a clean test environment with payment and deployment environment variables unset. The automated suite uses no real Stripe credentials.

```sh
node build.js
node --test tests/*.test.js
node beta/build.mjs
node --test beta/check.mjs
```

[Recorded automated checks](TEST-RESULTS.txt) · [Developer setup](BUILD.md) · [Stripe plan](STRIPE.md)
