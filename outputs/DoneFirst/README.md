# DoneFirst 0.5

[Wi-Fi setup](WIFI.md) · [Android and payout guide](ANDROID.md) · [Private browser beta](BETA.md)

The current native target is Android. Install **DoneFirst-Android-WiFi.apk** to use the offline sample or link this PC without USB debugging. Open **Start DoneFirst Wi-Fi.cmd** on the original PC for the connected mode. Use **Start Android Beta.cmd** on the original PC for a separate USB-connected test, or use **DoneFirst-Preview.apk** to try a local sample family. The existing hosted version remains available.

The family home has three choices. **App Access** controls when children can use selected apps. **Paid Chores** tracks a separate monthly budget and gives children credit for approved work. **Family Management** connects children and devices to one parent account.

## Two-phone private beta

[Open DoneFirst on either phone](https://donefirst-family-beta-qd3pb0g.bladedzebra1024.chatgpt.site) · [Scan the QR code and follow the setup guide](BETA.md)

The hosted version uses its own private family records. Use two adult-controlled phones, fictional information and practice funds. This route works without the Windows launchers. Device restrictions and installations are simulated.

## Other ways to test

| What you want to test | Open on Windows | What it uses |
| --- | --- | --- |
| Try the screens on one device | **DoneFirst Preview.html** or **DoneFirst-Preview.apk** | A sample family and simulated controls |
| Connect a parent and a child | **Start DoneFirst.cmd** | Local server, real sign-in and stored practice credits |
| Try adding funds | **Start Stripe Sandbox.cmd** | Test-only Stripe Checkout, separate encrypted family data |

The two servers have separate databases. Use fictional profiles and a non-personal sample image. For payment setup, see [Stripe and DoneFirst](STRIPE.md). For coverage and release blockers, see the [test report](TEST-REPORT.md).

## Open the preview

Open **DoneFirst Preview.html** in a current browser, open **index.html** from the extracted source, or install **DoneFirst-Preview.apk** on an Android 10 or later test device with an updated Android System WebView. The APK is locally signed and requests no network or administration permissions. The browser and APK each keep their own sample family. They simulate restrictions and payments. Use fictional contact numbers and test images.

If you already have the earlier preview open, reload that file to retain saved changes in the same browser. The file and app keep their existing storage identifiers. **Preview controls** on Family home can advance the sample date or restore the original sample family.

## Notes and photos

- Tap **Notes** at the top of any screen in Parent view. Choose one child, type a message and select **Send note**. The note appears for that child when they open DoneFirst. If DoneFirst is already open, the note appears when there is no other dialog in the way. **Got it** marks the displayed notes as read. Children can reopen **Notes** anytime. Siblings cannot see each other’s messages.
- For a child’s picture choose **Family Management → child profile → Add photo**. DoneFirst crops the center to a square and saves it immediately. Use **Change photo** or **Remove photo** to update it. Use a sample image while testing.

## Try App Access

1. Select **App Access → Review photo**. Approve Mia’s sample illustration. Her math test still blocks Roblox and Minecraft. Switch to **Child view**, take the test and pass it to finish the rule. Incomplete tasks are orange. Completed tasks are green.
2. Choose **Put toys away**, attach a test image and send it. Return to **Parent view** to approve or request another picture with a note. Each chore has a separate photo and decision.
3. Select any approved app and choose **Assign a test or chore now**. This starts a new assignment for today. To repeat it, choose every day or specific weekdays. Create a group by selecting several apps. All active requirements on an app must pass. Editing a rule resets its progress.
4. To try a three-hour video rule, choose **New rule**, select an open app like Chrome, choose a test and select **Starts → After usage**. Set three hours. In **Child view**, open that app’s detail screen. Add two hours, then 30 minutes with the preview buttons. The warning opens the tasks. Finish them early to avoid that block, or dismiss the warning and add another 30 minutes to see the limit. Photos still require timely approval. A group combines usage across its selected apps. Use separate rules for independent limits.
5. **New apps** shows sample installations and lets the parent deny or approve each app. A denied app remains here until approved. Approved apps appear under App Access. Controls for holding new installations and for notifications are in **Family Management → child profile**.
6. **Skip today’s blocks** temporarily opens every app for that child, including denied and pending apps. End the pass early or let it expire at midnight in the family’s time zone. Daily progress and time counters reset then. A one-time rule expires then too.

### Questions and difficulty

Choose math, reading, science, geography or several subjects. Set difficulty from 1 to 10, a passing percentage and 3, 5, 8 or 10 questions. In **Family Management** choose an age and optionally override the estimated US grade. Children under 13 receive hints. Grades and difficulty guide selection. The material has not been evaluated as a school curriculum.

The generator remembers the last 140 prompts in each subject per child. That covers a daily ten-question test for two weeks. A failed attempt generates a different set on retry. Some question formats recur. The connected service checks [World Bank country data](https://datahelpdesk.worldbank.org/knowledgebase/articles/898590-country-api-queries) and [USGS earthquake records](https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php) every 14 days to update reference facts for geography and science. It generates questions locally. Offline previews use a saved snapshot.

### Emergency access and device limits

Before adding **Calls**, **Texts** or **Block All**, save at least one full trusted number in the child’s settings. Block All clears other selections and includes eligible browsers. Emergency services and trusted numbers are exempt from the outgoing call filter. Incoming calls and carrier texts remain available. Their rule status is simulated. Apple communication restrictions require separate Screen Time setup.

The connected Android build needs a fully managed device for app suspension and an additional role for outgoing call filtering. iOS shields require authorization and local selection of individual apps. DoneFirst and essential system functions stay available. No device lock, network update, notification or interruption is guaranteed to occur at an exact second. See [mobile setup and limitations](BUILD.md) before testing.

## Try Paid Chores

Open **Paid Chores → Create plan**. Amounts are in USD. Choose the chore name, children, due date, cutoff and number of occurrences per child. Choose Midnight or Set time separately for each row. Add a separate row to assign it on another day. Every occurrence requires a separate photo and parent approval.

| Plan | What to enter | Result |
| --- | --- | --- |
| Total balance | $100, five children, 20 occurrences each | $20 per child, $1 per chore |
| Total balance | $100, five children, 10 occurrences each | $20 per child, $2 per chore |
| Accumulative | Dishes for Mia at $10 and Sweep Kitchen for Noah at $6 | $16 to fund |

A total balance splits equally among participating children, then equally among each child’s assignments. The first shares receive any leftover cents. The preview shows the amounts before confirmation. Add three more children in **Family Management** to try the five-child examples with the sample family.

1. Choose a practice card or bank account. Leave **Repeat this plan monthly** on for recurring credits. Save the plan and confirm the displayed amount.
2. Choose a chore, then **Try as** the child. Send a test image. In **Parent view**, open the waiting submission. Approve and credit the listed amount or send it back with a note.
3. Check the family’s remaining balance and the child’s history. Approving Mia’s $10 chore leaves $6 in the example. The credit is recorded once and does not unlock an app.
4. A funded month keeps its original assignments and prices. Edits apply to the next month. The preview can advance to the next month. Each row opens on its chosen day in the family time zone. Repeating plans keep that day of the month, capped to the last day of shorter months. If funding is delayed past a chosen date, that row opens on the funding day.

### Child payouts and cancellation

Open **Family Management → child → Child payouts**, select a practice debit card or bank account, then choose a payout schedule. Weekly and every-two-weeks schedules use an initial date. Monthly schedules use the chosen day, capped to the last day of shorter months. Daily payouts start the following midnight. Approved credits move into payout history automatically when the schedule comes due. Each credit can be included once. With scheduling off, earnings wait until payouts resume. No real funds move.

**Remove chore**, next to Edit plan, cancels a funded occurrence or removes a row from the editable plan. Removing the last plan row stops future funding. Funded amounts never redistribute. Canceled work goes to Unpaid and can no longer earn credit.

### Cutoffs and Unpaid

At each chore’s cutoff, incomplete chores and unfinished retries lock permanently. Their amounts move out of the available balance and into **Unpaid**. An on-time photo stays eligible while the parent reviews it. Returning that photo after its cutoff moves the chore to Unpaid. Each child can see their own missed chores.

In practice mode, choose **Paid Chores → Unpaid → Payout** and confirm the amount to credit the parent’s practice balance. With Stripe sandbox enabled, the same action requests a test refund for each original payment. The return appears in **History** and cannot be collected twice. To try this, leave a chore due today unfinished and use **Advance to tomorrow** in Parent view.

The default payment flow is a practice ledger. No real card or bank account is charged and no child receives a cash transfer. Developers can configure optional Stripe sandbox checkout on the connected website. Use test data only.

## Try separate parent and child sessions

Extract the source ZIP. Windows launchers can use the Codex runtime on this PC or a Node.js 24 installation. Double-click **Start DoneFirst.cmd** on Windows or run `node server.js` in this directory. Open [the local login](http://127.0.0.1:4317/) while it runs. No package installation is required.

1. Choose **Create a parent account**. Use a test email, a new password, a device name and the first child’s nickname. After signing in, open **Parent account → Get a recovery code**. Save the code privately. It works once, and generating another replaces it. Email delivery and verification are unavailable.
2. Choose **Family Management → Add child** to add siblings and edit individual learning profiles, emergency numbers and app preferences. Notification preferences apply to the family.
3. In another browser profile or private window choose **Child device**. The parent enters the same credentials, names the device and chooses the child. Avoid saving the parent password on a child’s device. Each browser profile holds one session. Tabs in the same profile share cookies.
4. Repeat on each child device. Use **Parent dashboard** on the adult’s devices. A linked child receives only their own tasks and balances. A parent can unlink a device in Family Management.
5. Choose **App Access** and select the child’s name to change profiles. Add an app and assign requirements. Browse the bell for photo submissions, test results, app unlocks and installations. Browser sessions can sync tasks and reviews. They cannot measure or restrict other apps.

A phone cannot reach another computer through 127.0.0.1. Use the [hosted beta](BETA.md) to connect two browsers. The Windows server needs its own private HTTPS deployment for remote access. See [BUILD.md](BUILD.md) for the service, signing, release requirements, testing limits and mobile builds. Icons use [Lucide](LUCIDE-LICENSE.txt).
