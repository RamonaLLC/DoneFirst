# DoneFirst data-retention and parent-rights implementation sheet — draft

Do not claim these operating commitments are live until operator approves and confirms the actual configured settings. Any pending retention choice must be resolved before public enrollment.

| Record | Purpose | Release candidate behavior | Operator confirmation / remaining work |
|---|---|---|---|
| Incomplete consent request and email | Verified parent enrollment | 1-hour request expiry; next running maintenance deletes active records; declined request removed on check | Confirm k-ID abandoned-challenge erasure and backups/logs. |
| Unused verified enrollment code | One-use enrollment | 72-hour expiry; active deletion and provider erasure queue at next running maintenance | Test provider hard erasure; confirm direct notice and consent evidence retention. |
| Parent account and current child profile, device records, settings | Authorized family operation | Delete on authenticated family/child removal or relevant update; linked sessions expire after 180 days; session-specific catalog/push data removed on expiry or unlink | Set finite inactivity review/deletion limits, notification and consent reactivation procedure, check adult age-out. |
| Quiz state and app usage minutes | Learning and parent-selected limits | Daily reset; per-subject history of up to 350 question prompts reduces immediate repetition | Implement/verify finite chronological lifespan for history, including inactive profiles. |
| Chore proof | Parent review | JPEG metadata removed, active proof removed after decision; unresolved proof expires after 30 days and task may need fresh proof | Verify no image is retained in logs, exports, restored data or provider; confirm backup expiry. |
| Closed household chore records and parent notes | Progress review and instructions | 90-day active-data cleanup | Confirm health checks and restoration does not resurrect expired records. |
| Alerts | Recent family events | 30-day active-data cleanup | Confirm actual cleanup and log policy. |
| Security and rate limiting | Security and abuse prevention | Transient IP and consent-email rate-limit records in memory; windows normally 10 minutes; next running maintenance removes expired entries | Confirm actual proxy/cloud logging, access and finite retention. |
| Consent records and provider erasure requests | Evidence of consent and erasure | Provider references linked to child, separate durable erasure queue retries until provider succeeds | Confirm necessary finite evidence lifespan, hard erasure and escalation on failed requests. |
| Protected recovery copies | Recovery from data loss | Deployment example recommends backup expiration after 30 days; not yet verified | Confirm actual retention, access, encryption, restoration procedure and erasure reconciliation. |

Before launch: confirm each duration and purpose, assign an owner, establish a recurring privacy/retention review, test expiry/deletion with fictional accounts and verify backups/processor erasure. Notify verified parents of material data-practice changes and obtain new verified permission before collecting, using or disclosing child information under the changed policy. The public privacy notice must describe actual retention, purposes and timeframes; do not leave unconfirmed placeholders in a published document.

References: [16 CFR 312.4](https://www.ecfr.gov/current/title-16/chapter-I/subchapter-C/part-312/section-312.4), [16 CFR 312.6](https://www.ecfr.gov/current/title-16/chapter-I/subchapter-C/part-312/section-312.6), [16 CFR 312.10](https://www.ecfr.gov/current/title-16/chapter-I/subchapter-C/part-312/section-312.10).
