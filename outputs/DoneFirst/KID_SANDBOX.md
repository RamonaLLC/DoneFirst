# DoneFirst k-ID CDK sandbox handoff

**No live hosting or Play Console is needed for this local consent exercise.** Real provider access is still unverified. The application must not enroll real children until the operator approves its policies, markets, data notices and provider agreement, completes provider testing and confirms hard erasure.

## Provider setup

- [Compliance Studio onboarding](https://docs.k-id.com/compliance-studio/getting-started): Revenant Services Inc must have an organization with CDK entitlement; new organizations are created through a k-ID representative. Kai and AgeKit+ are different products. Confirm CDK pricing, agreement, data processing and the hard-delete entitlement before accepting any plan or charges.
- [Create a CDK product](https://docs.k-id.com/compliance-studio/creating-product) named DoneFirst. In [API Configuration](https://docs.k-id.com/compliance-studio/product-api-configuration) configure the United States only (50 states and District of Columbia for initial enrollment; review applicable state-level requirements), minimum age 4, no data-lite access, and a custom consent permission with minimum age 4, threshold age 18, guardian approval required and off by default. Do not mark the permission Essential: guardians must be able to withdraw it. Use the actual permission identifier from Studio as DONEFIRST_KID_PERMISSION (suggested family-controls). Confirm that it is guardian-managed at every supported age and jurisdiction.
- Suggested parent-facing name: DoneFirst family features and parental controls. Description: Allow DoneFirst to process the child's parent-entered profile, learning and chore activity, optional images and family notes, and explicitly configured device/app controls to provide family tasks and monitor selected app usage. The parent can withdraw permission or delete the child's profile. No access until approval.
- [Notices](https://docs.k-id.com/compliance-studio/product-notices): include every actual category, including identifiers, nickname/age/grade, app catalog, selected app usage, device status and identifiers, education/task/quiz activity, notes, private optional images, optional trusted adult contact numbers, parent email, consent records and security/infrastructure logs. Verify the guardian receives the correct direct notice and legal links in each applicable jurisdiction; do not enable real enrollment with draft or inaccessible notices.
- Push the configuration to **Test**, then in [Developer Settings](https://docs.k-id.com/compliance-studio/developer-settings) create a Test API key. Confirm Developer Settings shows the canonical test API URL. Use the real permission ID and test key only; never put the key in Git, pasted code, a browser client, a chat or visible shell command history. Confirm all data processing and verification terms privately. Configure test target origin if requested. A provider review/approval and separate live configuration remain necessary for launch.

## Local test launcher

Using Node 24, in this directory, run:

    node build.js
    node scripts/kid-sandbox.js

Before the second command, supply DONEFIRST_KID_TEST_API_KEY securely in the launching process environment (not in command history, code, or screenshots). Set DONEFIRST_KID_PERMISSION if the actual configured identifier differs from family-controls. The launcher refuses production, always uses the provider's test host, and creates an isolated in-memory database. Open http://127.0.0.1:55347/parent-consent in a separate browser profile from existing local DoneFirst sessions to avoid overlapping localhost cookies. A custom test port is optional via DONEFIRST_KID_TEST_PORT. Use a designated reachable adult test mailbox; the provider may send real email. Never enter real children, identification documents or payment credentials.

## Expected verification matrix

For each supported market, use only synthetic families. Read the provider's actual [age gate requirements](https://docs.k-id.com/api/endpoints/get-age-gate-requirements) and verify the parent-entered integer-age method is appropriate. This integration sends age in years, not a date of birth; markets requiring other age-collection or assurance methods must not launch until supported and verified. Test boundary ages 4, 8, 12, 13 and 17 (other market thresholds where applicable). In Test Mode use Mock Providers first, followed by provider-specific sandbox presets if needed; never use real identity documents. [Testing](https://docs.k-id.com/concepts/testing) and [verification methods](https://docs.k-id.com/concepts/verification-methods).

| Scenario | Expected outcome |
|---|---|
| Parent signup before verification | Rejected; no profile stored. |
| Younger child and teen | Correct guardian challenge, approved direct notice and legal documents, matching verified guardian email, active minor/youth session with guardian-linked identity and enabled guardian-managed permission. |
| Parent denies or email differs | No enrollment code. |
| Abandoned/expired URL | Test URLs may expire after 7 minutes; use the restart action. The local request expires after one hour. No enrollment without fresh verified approval. |
| Replay, wrong account or wrong purpose | Rejected; no second profile from the same receipt. |
| Child attempts editing age/name, signing up, adding another child | Rejected. Parent cannot edit verified age without a new reviewed consent process. |
| Parent withdraws permission from Family Connect | Within 60-second server cache window, child access and new monitoring collection stop; parent can review/remove existing information and manage siblings, but cannot add new assignments or data for the withdrawn child. |
| Parent removes access, deletes child/family | Confirm the local profile is removed, child session cannot access data, provider hard-erasure request succeeds, and deletion is reconciled. Hard deletion is a provider-only entitlement. |
| Unavailable provider, unexpected response, unlinked guardian | New enrollment and child access fail closed. |

After synthetic tests, delete each test child and family through DoneFirst and verify erasure with the provider before shutting down the in-memory server. Provider response codes for an already absent session do not prove a previous hard erasure. Reconcile stalled deletion requests and abandoned provider challenges/unused sessions through the provider's verified operational workflow before production.

## Remaining release restrictions

The current implementation does not claim live k-ID verification, legal approval, document-version enforcement for every market, or production erasure confirmation. Confirm real test response shapes, exact notice and legal-document acceptance, provider policy and age collection, expiry/restart and withdrawal behavior, rate-limit handling, and the operator's cleanup process. [Provider prelaunch checklist](https://docs.k-id.com/cdk/prelaunch-checklist).
