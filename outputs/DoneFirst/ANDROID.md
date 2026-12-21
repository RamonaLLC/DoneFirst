# DoneFirst Android beta 0.5

**Start with [Wi-Fi setup](WIFI.md).** Install DoneFirst-Android-WiFi.apk and choose the offline sample or connect to your PC. The USB option below remains available.

Use a dedicated Android 10 or later test phone with a current Android System WebView. Use fictional names and sample photos. All balances and payout destinations in these builds are simulated. No bank, card or Stripe details are required.

## Pick one test

| Goal | Open | Where the family lives |
| --- | --- | --- |
| Use the phone without USB debugging | **DoneFirst-Android-WiFi.apk** | Separate local Wi-Fi family on the original PC, or the included offline sample |
| Quickly try the new features on one phone | **DoneFirst-Preview.apk** | Offline sample family on the phone. Switch between parent and child, then advance the day. |
| Connect your Android phone to your Windows parent dashboard | **Start Android Beta.cmd** on this PC | Separate local practice family. The launcher offers to install **DoneFirst-Android-Beta.apk**. Keep the USB cable connected. |
| Keep using your existing private family | [Open the private browser beta](https://donefirst-family-beta-qd3pb0g.bladedzebra1024.chatgpt.site) in Chrome | Existing owner-only hosted family. Can use this PC for the parent view and Chrome on Android for the child view. |

These families do not exchange data. Only the browser beta requires the site owner’s ChatGPT login. Keep those signed-in browsers under adult control. For a dedicated device, use the USB build without signing into ChatGPT on the phone.

## Connect the phone and PC later

1. On this Windows account, keep the original project folders together. The USB build uses a private certificate for this PC. The phone needs no system certificate or device management enrollment.
2. Connect one dedicated Android phone using a USB data cable. Enable USB debugging in its developer options for the session and approve only this PC. See [Android’s device testing guide](https://developer.android.com/studio/run/device).
3. In the original **outputs** folder, double-click **Start Android Beta.cmd**. On the first run type **Y** to install DoneFirst USB. Approve installation on the phone if prompted. On later runs press Enter to use the installed app. Leave this window open.
4. On your PC, open [the USB parent dashboard](http://127.0.0.1:4321). Choose **Create a parent account**. Use a new test login, nickname and the temporary testing invitation displayed in the launcher. Save a recovery code privately under your initials. For later tests, sign in with your existing USB family.
5. On Android, open **DoneFirst USB**, choose **Child device**, enter the same DoneFirst test login yourself, then **Choose child → Link device**. Start by sending a parent note. Check that it appears on the phone.
6. When finished, press **Ctrl+C** in the PC window and disconnect the cable. Turn USB debugging off when no longer needed. After reconnecting, restart the launcher and tap **Retry** or reopen the app. The local family stays on this PC.

If the phone is missing, check the cable and USB debugging prompt. If you see a certificate warning, stop and use the matching APK and launcher in the original workspace. Never bypass certificate errors. The local test certificate lasts one year. The source ZIP excludes private keys, the Android toolchain and test data.

## Test the new features

- **Payouts**. On the parent dashboard, open **Family Management → child → Child payouts**. Choose Daily, Weekly, Every two weeks or Monthly. Choose a sample debit card or bank account. Pick the first date for weekly schedules or the day number for monthly schedules. Check the next payout preview and tap **Save settings**. Each child can have a different schedule.
- **Cutoffs**. Open **Paid Chores → Create plan**. Try a $16 fixed plan with Dishes and Sweep. Keep Dishes on Midnight, then choose Set time on Sweep and set a time a few minutes ahead. Each assignment uses its own photo. Fund the plan with practice credits. Approve the first photo and leave Sweep incomplete. At the chosen minute, Sweep locks and $8 moves to **Unpaid**. A photo sent before the cutoff remains reviewable until the parent decides.
- **Cancellation**. Use **Remove chore** beside **Edit plan**. Canceling an open funded assignment sends its amount to Unpaid. A pending photo is discarded after confirmation. A plan removal affects future or unfunded rows only. To stop a chore both now and next month, remove both entries. Earned credits are protected.
- **Review payments**. Check **Paid Chores → View history**. The child’s approved credit appears under Awaiting payout until the next scheduled midnight in the family time zone. The tracker advances on the next sync after downtime. A payout for the 31st uses the last day of shorter months, then returns to the 31st. Choose Off to keep earnings waiting. The separate Unpaid payout returns canceled or missed funds to the parent’s practice balance.
- **Fast test**. In the offline preview, choose Daily and approve one photo. Switch to the parent view and choose **Advance to tomorrow**. Check for one payout in history. Refresh or reopen the app to check it was recorded only once.

## Scope

Android is the current native target. Apple source remains available for a later phase. No device was installed, reset, enrolled or tested during packaging. This test covers family sync and practice payments. Actual app suspension requires separate managed-device setup and verification. Do not reset your phone or grant device-owner access for this walkthrough. Incoming calls, carrier texts and full-device lock are unsupported. Do not rely on DoneFirst for safety controls or place emergency test calls.
