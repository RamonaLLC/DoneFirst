# DoneFirst

Android beta **0.8** for family app access, educational activities and household chores. In **Chores** and **App Access**, set **Require photo** separately for each chore. Keep it on for parent approval or turn it off to let a child tap **Mark done**. Only App Access tasks affect app restrictions.

In **App Access → New apps**, choose **View in app store** to check a pending or denied app on Google Play. In **Family settings → Suggest a change**, parents can open an email draft addressed to revenantservicesinc@gmail.com and send it from their email app.

Parents can open a no-photo completion alert or the completed chore and choose **Send back** with an optional note. Linked apps block again on the next managed device sync. Other completed tasks stay done.

## Downloads

| File | Use |
| --- | --- |
| [DoneFirst Android Wi-Fi APK](outputs/DoneFirst-Android-WiFi.apk) | Recommended. Install on Android 10 or later. Choose the offline family or link to the matching Windows PC. |
| [Windows Wi-Fi launcher](<outputs/Start DoneFirst Wi-Fi.cmd>) | Run from the original workspace. [Read the setup guide](outputs/DoneFirst/WIFI.md) first. |
| [USB Android APK](outputs/DoneFirst-Android-Beta.apk) | Alternative build for the matching USB launcher and computer. |
| [Offline preview](outputs/DoneFirst-Preview.apk) | Standalone 0.8 sample with no network permissions. |

On the APK file page choose **Download raw file**. A GitHub copy does not include a PC’s private credentials. If you are using another computer, build a matching Wi-Fi APK following the [developer notes](outputs/DoneFirst/WIFI.md#developer-notes).

## Project

- [Feature guide](outputs/DoneFirst/README.md) and [Android instructions](outputs/DoneFirst/ANDROID.md)
- [App and server source](outputs/DoneFirst/) and [Android project](outputs/DoneFirst/native/android/)
- [Browser beta source and setup](outputs/DoneFirst/BETA.md)
- [Build notes](outputs/DoneFirst/BUILD.md) and [APK checksums](SHA256SUMS.txt)

For an existing installation, update the matching app and restart the PC launcher with the 0.8 source. Older family records are upgraded when opened. Use fictional family data. A standard installation does not enable managed-device enforcement. This beta has not been tested on an Android device.
