# DoneFirst Android beta 0.9

**Start with [Wi-Fi setup](WIFI.md).** Install DoneFirst-Android-WiFi.apk and choose the offline sample or connect to your PC. The USB option below remains available.

Use a dedicated Android 10 or later phone with a current Android System WebView. Use fictional names and sample photos. Update the app and restart the matching PC launcher together.

## Pick one test

| Goal | Open | Where the family lives |
| --- | --- | --- |
| Use the phone without USB debugging | **DoneFirst-Android-WiFi.apk** | Separate local Wi-Fi family on the original PC, or the included offline sample |
| Quickly try the new features on one phone | **DoneFirst-Preview.apk** | Offline sample family on the phone. Switch between parent and child, then advance the day. |
| Connect your Android phone to your Windows parent dashboard | **Start Android Beta.cmd** on this PC | Separate local practice family. The launcher offers to install **DoneFirst-Android-Beta.apk**. Keep the USB cable connected. |

These families do not exchange data. For a dedicated device, use the USB build without signing into ChatGPT on the phone.

## Connect the phone and PC later

1. On this Windows account, keep the original project folders together. The USB build uses a private certificate for this PC. The phone needs no system certificate or device management enrollment.
2. Connect one dedicated Android phone using a USB data cable. Enable USB debugging in its developer options for the session and approve only this PC. See [Android’s device testing guide](https://developer.android.com/studio/run/device).
3. In the original **outputs** folder, double-click **Start Android Beta.cmd**. On the first run type **Y** to install DoneFirst USB. Approve installation on the phone if prompted. On later runs press Enter to use the installed app. Leave this window open.
4. On your PC, open [the USB parent dashboard](http://127.0.0.1:4321). Choose **Create a parent account**. Use a new test login, nickname and the temporary testing invitation displayed in the launcher. Save a recovery code privately under your initials. For later tests, sign in with your existing USB family.
5. On Android, open **DoneFirst USB**, choose **Child device**, enter the same DoneFirst test login yourself, then **Choose child → Link device**. Start by sending a parent note. Check that it appears on the phone.
6. When finished, press **Ctrl+C** in the PC window and disconnect the cable. Turn USB debugging off when no longer needed. After reconnecting, restart the launcher and tap **Retry** or reopen the app. The local family stays on this PC.

If the phone is missing, check the cable and USB debugging prompt. If you see a certificate warning, stop and use the matching APK and launcher in the original workspace. Never bypass certificate errors. The local test certificate lasts one year. The source ZIP excludes private keys, the Android toolchain and test data.

## Chore workflow

- Open **Chores → Create plan**, add Dishes and Sweep, and choose a child for each. Give one a custom cutoff and leave the other at midnight. Save the plan.
- Set **Require photo** separately for each chore. When enabled, the child submits a picture and a parent approves it or requests another photo in **Photos to review**. When disabled, the child taps **Mark done** to complete the chore immediately. App Access rules support the same choice per chore.
- In **Family settings → Parent notifications**, enable **Allow device notifications** to receive Android alerts. Tap a no-photo completion in the bell or on Android to open that chore. Choose **Send back** and optionally include a note. The linked rule blocks its apps again when the managed device syncs. Android background alerts can be delayed.
- **Remove chore** cancels an assignment or stops future repetitions of a plan entry. **Chore history** shows approved, missed and canceled tasks.
- Use **App Access** for tasks tied to unlocking specific apps. The separate Chores list does not affect app restrictions.

## Repeating usage limits

Choose an app, then **Set usage limit**. Set its usage interval and the test or chores that must be completed each time. For an example, every three hours of use triggers a fresh round. Photo-required app access remains blocked while the review is pending or sent back; approve the matching round to count it complete. The beta tracks usage locally and syncs; verify behavior on a dedicated managed device before relying on restrictions.

## Scope

Android is the current native target. Apple source remains available for a later phase. No device was installed, reset, enrolled or tested during packaging. Actual app suspension requires separate managed-device setup and verification. Do not reset your phone or grant device-owner access for this walkthrough. Incoming calls, carrier texts and full-device lock are unsupported. Do not rely on DoneFirst for safety controls or place emergency test calls.
