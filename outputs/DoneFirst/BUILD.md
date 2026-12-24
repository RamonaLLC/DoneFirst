# DoneFirst development and release notes

**0.10 release candidate:** The private beta instructions below are historical/testing only. Production activation now requires the managed k-ID consent configuration, operator-approved privacy and terms, real HTTPS, an encrypted persistent database and private signing configuration. Follow [GOOGLE_CLOUD_HANDOFF.md](GOOGLE_CLOUD_HANDOFF.md) and [PLAY_STORE_READINESS.md](PLAY_STORE_READINESS.md) for the actual release.

This is a single-process pilot for a controlled test environment. The current native focus is Android. The preview APK is offline. The USB APK uses a dedicated local HTTPS origin. The production-oriented Android project still expects its own private service. The Apple project remains in source for a later release.

## Android Wi-Fi build

[Wi-Fi setup and build notes](WIFI.md) cover the private network launcher and signed Android app. The Wi-Fi build uses a separate native launcher, an app-specific trust anchor and a one-use pairing code. The owner must explicitly start the PC service and select the interface. The Android packages have not been tested on a physical device.

## Android USB test build

Use [the Android instructions](ANDROID.md) from the original workspace. Run `outputs\Start Android Beta.cmd --check` to exercise the Windows launcher without using any device. It runs against an in-memory database. The normal launch uses separate encrypted family records, a local browser endpoint on port 4321, and TLS on port 4322 for Android over USB. It will ask before installing an APK. No automatic enrollment or device-owner provisioning is performed.

To rebuild in the original workspace run `outputs/DoneFirst/native/android/Build-Usb.ps1` with PowerShell 7. It uses the JDK 17, Android SDK 36, build tools and project-private Android test keys in the workspace. The USB package trusts its own local test certificate. No private keys are included in the APK or source archive. An independent rebuild needs corresponding tools plus a new certificate and signing key. A differently signed APK cannot update an existing install.

## Hosted phone beta

See [the two-phone instructions](BETA.md). The hosted beta uses an ES module worker, the platform's authenticated visitor ID and a private R2 bucket named `BUCKET`. It has its own practice-only storage. Do not point the native apps at this URL. Their session and monitoring APIs require the separate Node server.

To reproduce the hosted build locally from the source archive, use Node 24 and run the following from the project root.

```sh
node build.js
node beta/build.mjs
node --test beta/check.mjs
```

The second step writes `beta/dist/server/index.js`. The tests use an in-memory storage substitute and synthetic visitor IDs. Keep the deployed site owner-only. The gateway must supply the trusted visitor identity and enforce the private access policy. Device roles live inside that account. A device stores its random session token in browser storage. The backend keeps a digest, expires the session after 14 days and limits the serialized family to 8 MB. Requests use conditional writes and retry conflicts. The diagnostic at `/beta-status` uses a temporary key outside family records. Beta family deletion replaces the active record with a null marker.

The Worker bundles the browser assets, rule engine, chore scheduler, lesson generators and saved facts. Regenerate the QR image if the hostname changes.

## Project map

| Path | Purpose |
| --- | --- |
| `core.js` | Family calendar, roles, progress, usage, grading, eligibility and overlapping rules |
| `questions.js`, `lessons.js` | Grade-aware question generators, hints and a rolling question history |
| `refresh.js`, `quiz-data.json` | Validated reference feeds and local snapshot |
| `chores.js` | Standalone household tasks, repeat schedules, cutoff handling, photo reviews and legacy family upgrades |
| `client/` | Shared responsive account, parent and child screens |
| `build.js` | Combines the local client into `index.html`, including its offline demo |
| `server.js`, `storage.js` and `apns.js` | Node HTTP API, SQLite storage, limited device credentials and optional Apple notifications |
| `native/android/` | Java app and managed-device monitor, plus a separate offline preview manifest |
| `native/ios/` | XcodeGen project with SwiftUI, WebKit, Family Controls, Managed Settings and a Device Activity extension |
| `tests/` | Deterministic rule and HTTP integration tests using isolated memory and temporary encrypted databases |

## Local build and deployment

Use Node 24. From the project root, run the following commands in order after a source change.

```sh
node build.js
node --test tests/*.test.js
node server.js
```

The server serves only the client, app icons, manifest and explicit API methods. It does not serve the directory. It reads index.html once at startup. Restart it after rebuilding. Do not serve the project root with a static file server.

For cross-device tests, put this one process behind a trusted HTTPS reverse proxy. Do not expose the development database or publish a public signup page. Point the proxy at `127.0.0.1:4317`. Configure these process environment variables before starting the server.

| Name | Meaning |
| --- | --- |
| `PORT` | Loopback HTTP port, default 4317 |
| `ORIGIN` | External HTTPS origin including scheme and any nonstandard port, without a trailing slash. This enables Secure cookies and checks the browser Origin header. Use normal port 443 for the mobile builds. |
| `DAYKEY_DB` | Absolute private path to a persistent database, outside source and web directories. The local default is family.sqlite. |
| `DAYKEY_REFRESH` | Set to `off` to disable the 14-day geography and science data check. |
| `DONEFIRST_DATA_KEY` | 32 random bytes encoded as 64 hex characters. Encrypts family documents and app catalogs. Back up separately before migrating an existing database. |
| `DONEFIRST_INVITE` | Shared private local test invitation only; production uses managed verified consent codes instead. |
| `NODE_ENV` | Production requires real HTTPS origin, private persistent database/data key, approved privacy and terms, and verified managed consent provider configuration. See deploy/server.env.example. |
| `APNS_TEAM_ID`, `APNS_KEY_ID`, `APNS_KEY_FILE`, `APNS_TOPIC` | Optional APNs team, key ID, private .p8 path and app bundle ID. Keep the key out of the source tree. |
| `APNS_PRODUCTION` | Set to 1 for a distribution build only. Otherwise the APNs sandbox is used. |

Use one trusted origin for the native apps. Do not host third-party content on it. The device bridge trusts its own web client. A public release needs a separate security and privacy review. Parent passwords use scrypt with per-account salts. The server stores token digests and role-scoped sessions. The child cookie cannot perform administrative actions. A child monitor can read only its profile’s policy and submit usage, status and setup information. A separate parent digest credential can read the type and ID of the latest unread event. Sessions expire after 180 days. Open web clients check for changes about every three seconds.

The old internal package identifiers, environment variable names and storage keys remain for upgrade compatibility. All public app names are DoneFirst.

## Learning data and notifications

The service checks the age of `quiz-data.json` at startup and hourly. Once the file is 14 days old, it fetches only [World Bank country reference data](https://datahelpdesk.worldbank.org/knowledgebase/articles/898590-country-api-queries) and [USGS public seismic observations](https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php). No child profiles or questions are sent to those sources. The service validates the response, saves a snapshot, and keeps the previous data on failure. It retries after a day. The project directory must permit writing that file. Run `node refresh.js` to refresh explicitly, then `node build.js` to embed the snapshot in a new preview. Math and reading are generated locally. The feeds supply facts, not a reviewed curriculum.

The in-app bell keeps up to 80 recent parent events. Choose a child under **Family Management** for family-wide notification preferences. Enable native notifications on each receiving device. Parent notifications can combine several events. Android uses an in-app sync and a best-effort 15-minute background job. iOS can receive APNs alerts with the environment values above. Devices may delay delivery. On each child device, enable **Allow time alerts**. A warning opens the matching daily tasks for the final 30 minutes of usage, or from the start for a shorter limit. Early photo work still needs approval. Use a separate rule for a different limit. Repeating usage limits assign independent rounds; pending and sent-back photo proofs keep linked apps blocked across midnight. The 0.9 HTTP/core tests cover recurring intervals and restart persistence; native enforcement still requires physical device testing.

Photo-free completions have a unique ID per attempt. Only a parent can return the matching completion. The server rejects an older ID after a retry, replacement rule or daily reset of App Access. Android receives opaque event IDs and types through the parent digest and opens the review only in the authenticated parent session. The bell and device alerts use the same family notification preferences.

## Household chores

Saving a plan creates assignments per child, day and occurrence in the family time zone. The server checks the current plan revision, parent and child permissions, cutoff and photo identifier. With **Require photo** off, the server allows the assigned child to mark the chore done directly. The default for older assignments and rules is to require a photo. An on-time submission stays pending after its deadline. Declining a late review closes that occurrence. Changes to household chores never change app lock state.

The shared calendar imports older assignments and keeps only scheduling, progress and review fields. Existing protected storage and the original signing identities stay outside the distribution.

## Connected Android app

1. Open `native/android` in Android Studio. The project targets SDK 36 and Android 10 or later. Use JDK 17 and a compatible Gradle 8.13 installation. The project does not bundle Gradle or an SDK. Set `origin` in `app/src/main/res/values/config.xml` to the private HTTPS service, with no trailing slash. Build the app module, or run `gradle :app:assembleDebug` from that directory. The connected manifest includes only the permissions required by this implementation.
2. The parent dashboard can run on an ordinary device. Actual suspension on the child phone requires an authorized fully managed device running DoneFirst as device owner. A normal consumer installation cannot grant itself this status. Use a dedicated enrollment test device and the platform’s supported provisioning process. Do not change ownership of a personal phone for a quick demo.
3. Sign in on the child installation using the parent's credentials, select **Child device**, assign the profile, then open **Family Management → Set up app controls**. Reconfirm the parent login. Review the disclosure before enabling the service and granting usage access. The opt-in monitor sends eligible app names and package IDs so the parent can select them. It sends usage totals for managed apps and whether a rule passed its threshold.
4. The first catalog of up to 500 eligible Android launcher apps populates App Access. Installation broadcasts and a roughly one-minute catalog refresh feed **New apps**. The optional hold applies to new packages. Approved apps remain known for the profile across devices. Ratings and short descriptions are included for a few known US Play listings. Check Google Play for unrecognized packages. Only enable holding on test devices within the catalog limit.
5. **Block All** covers eligible third-party launcher apps and selected bundled apps including Chrome, YouTube, Google Search, Samsung Internet, Firefox and Edge where Android permits. The monitor excludes DoneFirst, launchers, the default phone and messaging apps and other system apps. It does not lock the entire operating system. Under **Family Management → Outgoing call settings** on the managed child device, the adult can request Android’s call redirection role. The filter permits emergency services, saved contacts, short numbers, uncertain calls and stale policies. It does not read messages, filter incoming calls or block carrier SMS. Calls or Texts on the dashboard show requested rules. Verify device capability before relying on them. See [Android’s outgoing call API](https://developer.android.com/reference/android/telecom/CallRedirectionService).
6. Check **Family Management → Linked devices** for reported status, missing mappings and errors. The visible foreground service checks cached schedules and polls the network about every five seconds. It also schedules a local recheck near midnight, a scheduled start, a warning or a usage threshold. It estimates daily usage from resumed and paused activities. Multi-window use, power management, delayed events or changing app installations can affect accuracy. Cached controls, including photo holds, stop applying at the next running check after 24 hours without a verified sync. Visible notifications must remain enabled. Verify this on managed hardware. Unlink while online and confirm recovery before ending a test.

See [Android package suspension](https://developer.android.com/reference/android/app/admin/DevicePolicyManager#setPackagesSuspended(android.content.ComponentName,%20java.lang.String%5B%5D,%20boolean)) and [foreground service requirements](https://developer.android.com/develop/background-work/services/fgs/service-types#system-exempted).

### Reproducing the offline Android preview

The delivered APK uses `PreviewManifest.xml` with the package `family.daykey.preview`, no internet permission and no administration receiver. To reproduce with the Android command-line tools, stage that manifest under the filename AndroidManifest.xml and copy the generated index.html to an assets directory. Compile the main resources with aapt2, link with `--custom-package family.daykey.app` and the assets directory, compile the generated R and Java files with JDK 17 against android.jar, and run D8 with minimum API 29. Add classes.dex to the linked APK, zipalign and sign using a local testing key. The preview package ID selects the offline asset and disables the JavaScript bridge. Never ship a preview signing key.

## Connected iPhone and iPad app

1. Use a Mac, Xcode, XcodeGen, a development team and authorized family test devices. The source targets iOS 17.4 or later. In `native/ios/project.yml` replace both bundle identifiers, the shared App Group ID and `DAYKEY_HOST`. Enter just the HTTPS hostname. Set the same App Group on the app and its monitor.
2. From `native/ios` run `xcodegen generate`, then open DoneFirst.xcodeproj. Configure signing for both targets. Enable Family Controls and App Groups for both, and Push Notifications and background remote notifications for the app. Request Family Controls distribution entitlements for both targets before release.
3. Sign into the parent dashboard. Add a named app for the child, for example “Video”. Sign in on the child’s iPhone with the same parent credentials, choose the child, open **Family Management → Set up app controls**, verify the parent, select the name and authorize Screen Time. Choose individual apps in Apple’s picker. Repeat for every name on each child device. Selections are local opaque tokens. The parent can then control the named apps and groups remotely. A missing mapping is not a protected app. Categories and web domains are excluded. The iOS implementation does not enumerate installations, intercept calls or block SMS. Use [Ask to Buy](https://support.apple.com/en-us/105055) for downloads and [Communication Limits](https://support.apple.com/guide/iphone/iph4df1c0dad/ios) separately.
4. The Device Activity extension uses local schedules and usage events to apply shields. The app polls while active. With APNs configured, rule changes trigger best-effort background refreshes. Apple can throttle or omit them. If a change has not arrived, open DoneFirst on the child device. A threshold reached in the extension applies locally and is reported on the next sync. Partial usage on Apple devices does not combine across devices. Tapping a child limit notification opens the matching tasks. Cached shields clear at the next evaluation after 24 hours offline. Schedule count, authorization status and OS delivery must be tested on hardware.

Read [Apple’s Family Controls configuration](https://developer.apple.com/documentation/xcode/configuring-family-controls), [app selection and privacy](https://developer.apple.com/documentation/familycontrols/familyactivityselection), [device activity and managed settings](https://developer.apple.com/documentation/managedsettings/connectionwithframeworks), and [background notification delivery](https://developer.apple.com/documentation/usernotifications/pushing-background-updates-to-your-app).

## Verification and release checklist

The Android build has not been verified on a phone. Validate linked accounts, deadlines and device controls before relying on them.

- Validate each OS with the target app already open at manual assignment, the threshold, the scheduled time, and midnight. Confirm that emergency calling, DoneFirst and the photo picker remain available. Test restart, sign-out, revoke, lost connectivity, failed schedules, time-zone differences, and daylight-saving changes. Compare the device’s actual state with the parent dashboard. Dashboard labels describe rule eligibility, not confirmed enforcement.
- Add email verification, test recovery without a saved code, and complete device attestation, credential rotation, robust throttling, audit logs without photos, and production storage protection. There is no verification that a submitted picture depicts the named chore. The parent judges it.
- The client reduces photo size and re-encodes images as JPEG. The default practice server stores family records in plaintext. The Wi-Fi and USB launchers use Windows-protected keys. Login metadata and device records still require private database storage. The preview uses browser local storage. Resolved or expired App Access images are removed from active records. Pending household chore images remain until a parent reviews them, including across months. This does not address all caches or backups. Use synthetic data until retention, deletion, backup, consent and child privacy controls have been reviewed.
- Test battery and data usage, photo upload failures, duplicate submissions, app reinstall, device administration removal, Apple token revocation and parental recovery. Add monitoring of actual policy application and an independently tested recovery mechanism before family deployment.
- Complete store eligibility, signing, privacy disclosures, release testing and distribution separately. No provider keys, Apple certificates, production endpoints or passwords are packaged.
