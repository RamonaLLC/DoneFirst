# DoneFirst 0.9 · Android over Wi-Fi

**Use the Wi-Fi APK on a dedicated Android 10 or newer phone.** The same APK includes an offline family. No USB debugging, device reset, enrollment or ChatGPT login is needed for this setup.

## Just open the app

Install **DoneFirst-Android-WiFi.apk** from the 0.9 build. Open **DoneFirst Wi-Fi → Explore the offline sample**. You can switch between parent and child views, try chores and quizzes, and advance the sample day. The offline family stays on the phone. You can leave it using Android Back and link to your own PC later.

## Connect to your Windows dashboard

1. Use the original Windows account and project folder. Put both devices on the same trusted home network. Your PC can use Ethernet. This launcher only offers network interfaces Windows marks as Private. Leave public or shared networks out of this setup.
2. Double-click **Start DoneFirst Wi-Fi.cmd** in the original **outputs** folder. Select the number beside your home network. This starts the service only for this session. It leaves firewall settings unchanged.
3. Open [the parent dashboard](http://127.0.0.1:4325) on the PC. Choose **Create a parent account** and use the **testing invitation** printed in the launcher, fictional details, and a new password. Save a recovery code privately. For an existing Wi-Fi family, sign in.
4. Open **DoneFirst Wi-Fi** on the Android phone. Enter the **computer address** and **eight-digit phone link code** shown in the launcher. Use just the address, with no port or https prefix. Tap **Link this phone**. The link code is separate from the family invitation and the parent password.
5. Select **Child device**, enter the same DoneFirst parent credentials yourself, choose the child's profile, and tap **Link device**. For a second parent device, choose **Parent dashboard**. Each link code works once and expires in ten minutes. Press Enter in the PC window for a fresh code.
6. Leave the PC running and the launcher open during the session. Press **Ctrl+C** when done. Reopen the launcher next time. For the same address, use **Open DoneFirst** on the phone. If the computer address changes or the 14-day link expires, link the phone again. Unlink unused devices in Family Management.

## What to expect

- **Separate families.** Wi-Fi, USB, the hosted browser beta and the offline sample each use separate storage. Your hosted family has not been migrated.
- **Chores.** Save a plan to assign chores immediately. Each has its own deadline and **Require photo** switch. Without a photo, the child taps **Mark done** to complete the assignment. Current history appears under Chores.
- **App access.** A normal APK installation runs the family workflow. Actual app suspension and usage monitoring require separate managed-device authorization. This setup does not enroll, reset or take ownership of a phone. Carrier texts, incoming calls and full-device locking are unsupported.
- **Privacy.** Keep the codes, passwords, private certificates and family data off GitHub. Use fictional details and sample photos in the beta. Never bypass certificate warnings. If the firewall blocks a connection, keep the service off public networks. The offline sample remains available.
- **Build status.** This version was packaged without running a new test phase. Installation, pairing, background notifications, managed-device support and real-world behavior remain unverified.

## Developer notes

The Wi-Fi app only trusts a private certificate authority created for this workspace. It never installs an Android or Windows system certificate. The PC listener uses HTTPS on a single selected private IPv4 address on port 4324. The parent interface listens on loopback port 4325. Each startup creates a short-lived server certificate for that address. The root identity and encrypted family database live outside the repository under **work/wifi-private**. The password is protected by the Windows user account. Back up the private workspace separately with appropriate access controls.

The published APK's connected mode belongs to the PC that built it. A new machine needs its own APK and local identity. From the project root, use PowerShell 7.4 or later, Node.js 24, JDK 17 under `work/jdk-17.0.21.1+2`, Android SDK platform 36 under `work/android-36` and Android build tools under `work/android-16`. The host requires Windows networking cmdlets. Run `node outputs/DoneFirst/build.js`, then `./outputs/DoneFirst/native/android/Build-Wifi.ps1`. A newly generated Android signing key cannot update an app signed with a different key. Keep the original signing identity private.
