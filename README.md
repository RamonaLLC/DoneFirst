# DoneFirst — 0.10 Google Play release candidate

Family app access, learning activities and household chores for parent-operated child accounts (ages 4–17). Initial enrollment: United States only (50 states and District of Columbia).

**Release status:** Source and preparation materials for 0.10 are consolidated here. All 53 automated core/server/private-browser tests and three browser UI checks passed, and an isolated Android debug App Bundle compiled with zero lint errors. This is **not a published or production-signed Play build**. Live HTTPS hosting, k-ID product and verifiable parental-consent testing, operator-approved privacy/terms, authorized physical-device testing, final production bundle signing and Play Console review remain outstanding. A separate upload identity was prepared privately; production still requires the confirmed package and actual HTTPS origin.

## Start here
- [Release readiness and test checklist](outputs/DoneFirst/PLAY_STORE_READINESS.md)
- [Google Cloud deployment handoff](outputs/DoneFirst/GOOGLE_CLOUD_HANDOFF.md)
- [Verified test results](outputs/DoneFirst/QA_RESULTS.md)
- [Local k-ID sandbox setup](outputs/DoneFirst/KID_SANDBOX.md), [direct parent notice draft](outputs/DoneFirst/PARENT_DIRECT_NOTICE_DRAFT.txt) and [security/retention review](outputs/DoneFirst/DATA_RETENTION_REVIEW.md)
- [Privacy notice draft](outputs/DoneFirst/PRIVACY_NOTICE_DRAFT.txt) and [terms draft](outputs/DoneFirst/TERMS_DRAFT.txt) — require operator review before publishing.
- [Store listing draft](outputs/DoneFirst/STORE_LISTING_DRAFT.md) and [fictional-data store assets](outputs/DoneFirst/store-assets/)
- [Application source](outputs/DoneFirst/) and [Android Gradle project](outputs/DoneFirst/native/android/)

## Important limitations
The Android app uses explicitly authorized managed-device enrollment and visible monitoring; a normal Play installation is a dashboard and task app, not automatically able to suspend other apps. The production guard prevents builds with placeholder hosting or missing upload-key configuration. Children cannot independently enroll or edit their identity/profile data, and managed consent must be validated against the real provider before live activation. No real family data, keys or credentials are included.

The three APK files and Windows launchers at the root of `outputs/` are retained **legacy 0.8 beta artifacts**, not 0.10 builds. Do not upload these APKs to Google Play or use them against the new production backend. Their matching old source is available at [the 0.8 Git commit](https://github.com/RamonaLLC/DoneFirst/tree/11a2e7219c1ebd3607015b425bdc9439bead6fc8). Existing commit history and legacy checksums remain intact. No debug AAB is distributed here.

Operator: Revenant Services Inc · revenantservicesinc@gmail.com.
