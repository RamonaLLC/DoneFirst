# DoneFirst 0.10 release-candidate verification
Verified December 24, 2026 in an isolated PC checkout. Original DoneFirst 0.9 files, APKs, GitHub main (0.8) and existing family records were not overwritten by this release-readiness work.

## Passed
- 40 core, server HTTP and release tests passed, covering family roles, device linking and revocation, rules, group usage, quiz attempts up to 25 questions, repeat usage intervals, daily rollover/DST, optional proof, photo hold/rejection, standalone chore deadlines, no-photo return, notices, recovery, deletion, encrypted database reopen, managed-consent approval and revocation, image metadata stripping, retention, and verified SQLite backup.
- 6 private-browser beta tests passed with fictional data.
- Two headless browser UI checks passed: managed consent portal → parent signup → child and family removal with a synthetic k-ID provider; sample app access → repeating 3-hour, 25-question quiz → photo review. Four visually reviewed 1200×2130 sample screenshots, 512×512 icon and 1024×500 graphic are in store-assets/.
- Android SDK 36 debug App Bundle compiled and signed using the isolated debug identity. Android lint: zero errors, nine warnings (intentional durable SharedPreferences writes, WebView JavaScript under restricted origin, older Wi-Fi text localization and backup-related compatibility warning). The two narrow lint annotations are documented: usage stats is a user-granted Settings app-op; systemExempted foreground service is permitted for device owners independently of exact alarms. No added exact-alarm, broad-package, storage, microphone, location or accessibility permissions.
- JAR signature verification reported verified for the debug test AAB. Its standard self-signed debug certificate is not a Play upload key. The debug origin is deliberately non-resolving and the application ID has a .dev suffix.
- Release bundle guard and backend production preflight correctly reject placeholder hosting, absent upload key or absent operator-approved privacy/terms/provider configuration.
- Isolated fictional-only local preview served at http://127.0.0.1:55346/preview and returned 404 for account/API requests. No actual family data or credentials were used.

## Still required before a production submission
1. Devin will configure the separate Google Cloud project, persistent encrypted storage, HTTPS domain, actual privacy and terms, backups and restricted credentials.
2. Establish the real k-ID provider account and approved product configuration for guardian-managed consent for **all child ages 4–17**. The custom server-side CDK workflow has been verified with synthetic provider responses only. Confirm actual plan/fees, processor terms, provider direct notice and actual hard erasure capability; run sandbox then production configuration validation. No real parent verification request or billing action has been taken.
3. Verify parent review/withdrawal, account deletion provider queue, exact live URLs, security operations and privacy documents with actual operator contact/legal details.
4. Test dedicated physical managed Android devices before relying on suspension, notification withdrawal, timing, calls or recovery. No device installed, reset, provisioned or enrolled by this work. Ordinary Play install cannot enable device-owner app suspension; reviewers must see accurate setup instructions.
5. Confirm first app package name (existing candidate base: family.daykey.app), configure actual HTTPS origin and protected upload signing key; build the real release AAB. Complete Play Console internal/closed testing, truthful permissions, Families, Data Safety, age/content rating, app access declarations and upload. Google decides acceptance.

See PLAY_STORE_READINESS.md, GOOGLE_CLOUD_HANDOFF.md and the privacy/terms drafts. The asset screenshots represent a fictional sample, not an assertion of real device enforcement.
