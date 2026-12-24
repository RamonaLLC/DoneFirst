# DoneFirst child-data information security program — operator review draft

**Internal only.** This is a proposed written program for Revenant Services Inc, not evidence that safeguards have been deployed or approved. No child account may go live until the operator has confirmed the controls below. Do not add live credentials, family information or security-sensitive infrastructure details to GitHub.

## Accountability
- Assign the responsible employee or officer [CONFIRM NAME/ROLE] to coordinate the information security program, maintain the written program and risk register, review evidence and stop launch if safeguards fail.
- Maintain an inventory of account, device, consent and child data, purposes, access, location, provider recipients, backup copies and retention schedules. Record the minimum necessary data and limits.

## Risk assessment and safeguards
- Before deployment and at least annually, document internal and external risks, likelihood, sensitivity, volume and potential consequences, including unauthorized family/profile access, credential compromise, provider revocation, misuse of a managed device, unsafe app restriction, image metadata, backups and restoration, child data retention, and outages.
- Assign mitigation, owner and completion date for each material risk; confirm controls before launch.
- Use role-separated and least-privilege operator/service accounts, administrator MFA, protected and rotated secrets, HTTPS, encrypted application data and restricted protected backup storage. Limit administrative access; log only what is necessary. Patch and monitor supported software.
- Use synthetic data for development/testing. Verify parent/child/sibling isolation, device approval, notification visibility, consent refusal/revocation, deletion, retention/backup expiry and safety recovery.
- Before allowing Google Cloud, k-ID or another provider to handle child data, review the services' capabilities and written contractual security assurances, processor practices, support for erasure, location, subprocessors and security incident obligations. Record approvals securely.

## Operations and verification
- Maintain a schedule for control checks: access and dependency review, secret rotation, secure backup verification/restore, consent and provider erasure queue monitoring, privacy requests, retention and incident response. Record actual deadlines and accountable roles [CONFIRM].
- On a security incident: contain access, preserve necessary evidence in restricted storage, document scope and impact, notify the appropriate accountable owner and assess legal notice obligations with qualified advice; restore safely, verify consent and erasure records, and record remediation.
- A parent may review the personal information collected about their child, request correction, refuse further collection or use and request deletion. Verify guardian authority by a proportionate secure process, provide records using a secure method, and document response completion and minimal evidence. Never request private child information over ordinary email. Handle withdrawal and deletion, including provider and backup copies, according to the actual retention rules.
- At least annually, and after material changes/incidents, reassess risks, test and monitor safeguards and revise the written program. Operator records review date, outcomes and sign-off [CONFIRM].

Authority: [16 CFR 312.8](https://www.ecfr.gov/current/title-16/chapter-I/subchapter-C/part-312/section-312.8) and [16 CFR 312.10](https://www.ecfr.gov/current/title-16/chapter-I/subchapter-C/part-312/section-312.10). Qualified review and actual operational implementation are still required.
