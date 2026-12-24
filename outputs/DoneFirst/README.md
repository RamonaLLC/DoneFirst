# DoneFirst 0.10 — Google Play release candidate

[Android setup](ANDROID.md) · [Wi-Fi connection](WIFI.md) · [Developer guide](BUILD.md)

DoneFirst helps families manage app access and household chores. Use **App Access** to set rules for selected apps, **Chores** to assign household tasks, and **Family Management** to update child profiles and devices.

## Release preparation in 0.10

The original 0.9 local beta remains separate. This candidate adds verified parent consent, data minimization, metadata stripping/retention, per-child erasure, public privacy and terms, explicit visible monitoring, and guarded Android App Bundle packaging. See [Play release readiness](PLAY_STORE_READINESS.md) and [Google Cloud handoff](GOOGLE_CLOUD_HANDOFF.md). Do not deploy with demo or test provider data. Physical managed-device testing and live k-ID/hosting configuration are still required.

## New in 0.9

- Configure 3 to 25 questions per quiz. Retries and later intervals use fresh questions.
- From an app's details, choose **Set usage limit**. Set hours and minutes, select the required test or chores, and choose repeat after every interval. Each interval requires a new completion, including several intervals in one day.
- Photo-required app access stays blocked during review and after rejection, including across midnight until the parent approves the outstanding proof. Other active requirements still apply. A parent day pass or paused rule intentionally takes precedence.
- Real app suspension requires the authorized managed-device setup; these checks do not verify enforcement on a physical phone.

## New in 0.8

Parents get a notification when a child marks a chore done without a photo. Tap the notification or open the completed chore to review it. **Keep done** leaves the completion in place. **Send back** lets you add a note and reopens only that chore. The child can use **Mark done** again after finishing the work.

- In **App Access**, sending back a chore blocks the linked apps on the next device sync, including when the child completed it ahead of a time limit. Other completed chores and tests stay complete. A day pass or paused rule still takes precedence. App Access completions expire at the daily reset.
- In **Chores**, a returned assignment stays open until its cutoff. After that, a parent can choose **Mark missed**. Household assignments have no linked apps.
- To mute these alerts, open **Family settings → Parent notifications** and turn off **Chores marked done without a photo**. Completed chores remain available for review.
- In a fresh sample family, open the bell and choose Mia’s **Feed Pepper** completion to try it.

## Parent controls

- **Require photo** is on by default for each chore in **Chores** and **App Access**. Turn it off for any chore a child can finish by tapping **Mark done**. A rule can mix both types of chores with a test. The apps open once all active requirements are complete.

- In **App Access → New apps**, choose **View in app store** on a pending or denied game or app. The link opens its Google Play page by Android package ID. Your decision stays unchanged until you choose **Approve** or **Deny**. Private, sideloaded or region-restricted apps may have no public listing.
- In **Family settings → Suggest a change**, choose an area and write a suggestion. **Open email draft** addresses it to revenantservicesinc@gmail.com. Review it and tap **Send** in your email app. Use **Copy suggestion** for webmail. DoneFirst adds no family details to the draft and does not save suggestions on the family server.

## Choose a setup

| Goal | Open | Where the family lives |
| --- | --- | --- |
| Try it on Android 10 or later | **DoneFirst-Android-WiFi.apk** | Offline sample, or your matching Windows PC when linked |
| Try it without the network | **DoneFirst-Preview.apk** or **DoneFirst Preview.html** | Sample on this device |
| Link a phone by USB | **Start Android Beta.cmd** | Original PC, using the USB build |
| Use two local browser profiles | **Start DoneFirst.cmd** | Local server on this PC |

Use fictional profiles and a non-personal sample image. Install the matching APK over the previous version and restart the updated PC launcher for connected sessions. Each setup stores its own family. The [browser beta](BETA.md) has separate storage and deployment.

## Open the preview

Open **DoneFirst Preview.html** in a current browser, open **index.html** from the extracted source, or install **DoneFirst-Preview.apk** on an Android 10 or later test device with an updated Android System WebView. The APK is locally signed and requests no network or administration permissions. The browser and APK each keep their own sample family. They simulate restrictions. Use fictional contact numbers and test images.

If you already have the earlier preview open, reload that file to retain saved changes in the same browser. The file and app keep their existing storage identifiers. **Preview controls** on Family home can advance the sample date or restore the original sample family.

## Notes and photos

- Tap **Notes** at the top of any screen in Parent view. Choose one child, type a message and select **Send note**. The note appears for that child when they open DoneFirst. If DoneFirst is already open, the note appears when there is no other dialog in the way. **Got it** marks the displayed notes as read. Children can reopen **Notes** anytime. Siblings cannot see each other’s messages.
- For a child’s picture choose **Family Management → child profile → Add photo**. DoneFirst crops the center to a square and saves it immediately. Use **Change photo** or **Remove photo** to update it. Use a sample image while testing.

## Try App Access

1. Select **App Access → Review photo**. Approve Mia’s sample illustration. Her math test still blocks Roblox and Minecraft. Switch to **Child view**, take the test and pass it to finish the rule. Incomplete tasks are orange. Completed tasks are green.
2. Choose **Put toys away**, attach a test image and send it. Return to **Parent view** to approve or request another picture with a note. Each chore with **Require photo** on has its own photo and decision.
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

## Chores

1. Select **Chores → Create plan**. Enter a chore and select one or more children. Choose the due day and either **Midnight** or **Set time** for that chore. Use **Add another chore** to add a row with a different schedule.
2. Choose **Repeat this plan monthly** if needed. A date beyond the last day of a short month uses that last day. Select **Save plan** to assign the work. Chores open on the due day in the family's time zone.
3. Each child opens their assignment. With **Require photo** on, the child sends a picture and the parent approves or requests another photo with a note. With it off, **Mark done** completes that assignment immediately. Only chores set through **App Access** affect app restrictions.
4. At the cutoff, open and retry tasks move to **Chore history** as missed. A photo sent before the cutoff can still be approved later. Declining it after the cutoff closes the assignment.
5. Use **Remove chore** beside **Edit plan** to cancel a single open assignment or remove future repetitions from the saved plan. Submitted work stays available for review unless you explicitly cancel it. Completed assignments stay in history.

Existing families are upgraded on the next sync. Previously completed chores count as approved. Older plans without an active assignment can be reused with **Save plan**.

## Try separate parent and child sessions

Extract the source ZIP. Windows launchers can use the Codex runtime on this PC or a Node.js 24 installation. Double-click **Start DoneFirst.cmd** on Windows or run `node server.js` in this directory. Open [the local login](http://127.0.0.1:4317/) while it runs. No package installation is required.

1. Choose **Create a parent account**. Use a test email, a new password, a device name and the first child’s nickname. After signing in, open **Parent account → Get a recovery code**. Save the code privately. It works once, and generating another replaces it. Email delivery and verification are unavailable.
2. Choose **Family Management → Add child** to add siblings and edit individual learning profiles, emergency numbers and app preferences. Notification preferences apply to the family.
3. In another browser profile or private window choose **Child device**. The parent enters the same credentials, names the device and chooses the child. Avoid saving the parent password on a child’s device. Each browser profile holds one session. Tabs in the same profile share cookies.
4. Repeat on each child device. Use **Parent dashboard** on the adult’s devices. A linked child receives only their own tasks. A parent can unlink a device in Family Management.
5. Choose **App Access** and select the child’s name to change profiles. Add an app and assign requirements. Browse the bell for photo submissions, test results, app unlocks and installations. Browser sessions can sync tasks and reviews. They cannot measure or restrict other apps.

A phone cannot reach another computer through 127.0.0.1. Use [Wi-Fi setup](WIFI.md) to link the Android app to the computer. The Windows server needs its own private HTTPS deployment for remote access. See [BUILD.md](BUILD.md) for the service, signing, release requirements, testing limits and mobile builds. Icons use [Lucide](LUCIDE-LICENSE.txt).
