# DoneFirst private browser beta

For Android installation and the connected USB test, see [Android quick start](ANDROID.md). The hosted family and USB family use separate storage.

[Open the private beta](https://donefirst-family-beta-qd3pb0g.bladedzebra1024.chatgpt.site) or scan the code below. The QR contains only this address. You can also find it in **Testing guide** inside DoneFirst.

![Scan to open DoneFirst](beta/DoneFirst-Beta-QR.png)

## Set up one family

1. Use **Chrome on Android** with a second adult-controlled browser on this PC or a second phone. Open the link on the first phone and choose **Continue with ChatGPT**. Only the Site owner’s ChatGPT account can open the beta. Keep both phones in your control throughout the test. The DoneFirst child screen restricts this app only. Never give a child access to your ChatGPT account.
2. On **Start a family**, use a fictional address such as `parent@example.com`, a new test password of at least 10 characters, a nickname such as Sam and a device name such as Parent browser. Tap **Create parent account**. This account is separate from your ChatGPT login. The first phone sets the family time zone.
3. Tap your initials in the upper right, then **Get a recovery code**. Store the one-time code privately. There is no email reset. Use only fictional information, sample images and fictional contacts in this beta.
4. Once the first phone shows **Family home**, open the same link on the second phone. Use the same ChatGPT account at the site gate. On **Welcome back**, choose **Child device** and enter the same DoneFirst test credentials. Name the device, tap **Choose child**, select Sam, then tap **Link device**. If you opened both phones before creating the family, reload the second phone first.
5. Leave both screens open. **Private beta · Parent** and **Private beta · Child** identify the roles on the main menu. Tap **Testing guide → Check connection** on either phone to verify storage. The check uses an isolated temporary record.

You can use Wi-Fi on one phone and mobile data on the other. You do not need a PC, install, payment details or a developer account for the browser test. The older preview APK and HTML file are offline demos. They do not join this family.

## First five minutes

| Parent phone | Child phone | Expected result |
| --- | --- | --- |
| Tap **Notes**, write “Ready for a quiz?” and send. | Open the main screen and tap **Got it**. | The note appears automatically. It stays available under **Notes**. |
| Open **App Access → Puzzle game → Assign a test or chore now**. Keep the math test and tap **Assign rule**. | Open **App Access**, find the test under **Today’s tasks**, and answer five questions. | Puzzle game shows Locked. Four correct answers pass the default test. The completed task turns green and the game shows Open on both phones. A failed attempt offers a new test. |
| Add a rule to **Web browser** with two chores. | Submit one non-personal photo for each chore. | Approve one photo at a time. The browser indicator stays locked until both pass. The actual browser stays usable. |
| Open **Paid Chores**. Assign one occurrence of Dishes for $10 and one of Sweep for $6 using individual prices. Choose today, save and add the $16 practice total. | Submit a test photo for Dishes. | Approve it on the parent phone. The child earns $10 in the ledger and $6 remains. App rules stay separate. |

## New paid chore checks

Open a child’s profile in Family Management to select the practice payout destination and schedule. In Paid Chores, set a different deadline on each row, then use Remove chore beside Edit plan to cancel an assignment. [See the detailed test steps](ANDROID.md#test-the-new-features).

## Try the edges

- **Time limit**. Assign Video player a rule with **Starts → After usage** and one hour. In the app details, add 30 simulated minutes. Check that the task is available early. Completing it now prevents today’s block. On a fresh rule, ignore the warning and add 30 more minutes to see the lock.
- **New apps**. From App Access open **New apps → Simulate install**. Deny the sample app, check its status on the child phone, then approve it. It moves into App Access.
- **Daily reset**. Keep a recurring rule and one unpaid chore due today. After midnight in the family time zone, reopen both views. The next sync resets the rule and moves missed work to **Unpaid**. A photo submitted on time remains eligible for review. **Payout** returns missed funds to the parent’s practice ledger.
- **More children**. Add a sibling in **Family Management**. Send the sibling a note. The first child should never see it. Try **Skip today’s blocks** for one child and check the other child’s rules are unchanged.

## Troubleshooting and cleanup

- Refreshes run about every three seconds while the page is visible. If the other phone appears behind, close any open dialog, bring the browser to the foreground, then use **Testing guide → Check connection**. Reopen the link in Chrome if the login window or a QR scanner's built-in browser interrupts setup.
- The private site uses one family per owner, with one DoneFirst role per browser profile. A second tab in that profile shares the role. If you need to change a child assignment, unlink the device from **Family Management** on the parent phone. Browser sessions last up to 14 days. Sign in again if the session expires or browser data is cleared.
- To end the trial, unlink the child phone while online, then sign out on the parent phone. Remove your ChatGPT session on any shared device separately. To erase test family records, use the parent initials, **Delete family account**, and the confirmation screen. Deletion removes every child, photo, rule, session, note and practice balance in that family.
- For feedback, record the phone model, OS, browser, steps, expected result and what occurred. Remove identifying details from screenshots. Keep passwords, recovery codes, API keys, child information and financial information private.

## What this build proves

The hosted beta uses shared private storage, server-checked roles, grading, photo approvals and a practice ledger. It simulates app installation, usage, blocking and communication rules. It cannot interrupt another app, block calls or texts, restrict a phone, measure device use, or guarantee alerts in the background. Do not rely on it for safety or try calling emergency services. The lesson engine uses a saved reference snapshot. This hosted build has no automated internet refresh, Stripe Checkout, bank connection or real payments.

Android hardware testing is pending. Use the [test report](TEST-REPORT.md) for the evidence and [native build guide](BUILD.md) for the separate device testing requirements.
