# Security Specification — SIMPEL CaLK & BMN

## 1. Data Invariants
1. **Strict Ownership Isolation**: Every `satkerProfiles/{profileId}`, `reportPeriods/{reportId}`, and subcollection `reportPeriods/{reportId}/modules/{moduleId}` belongs exclusively to `ownerId == request.auth.uid` and requires a verified email (`request.auth.token.email_verified == true`) for all writes.
2. **Parent Relational Integrity (Master Gate)**: A `ReportPeriod` cannot be created unless its referenced `satkerProfiles/{satkerId}` exists and is owned by `request.auth.uid`. A `ReportModule` cannot be created, read, updated, or deleted unless its parent `reportPeriods/{reportId}` exists and is owned by `request.auth.uid`.
3. **Immutable Identity & Creation Metadata**: `ownerId`, `createdAt`, `satkerId`, and `reportId` can never be reassigned after creation.
4. **Temporal Integrity**: `createdAt` on create and `updatedAt` on create/update must equal `request.time` (server timestamp).
5. **Terminal State Lock**: Once `reportPeriods/{reportId}.status == 'final'`, data fields (`title`, `periodType`, `periodValue`, `fiscalYear`, `overallProgress`, `isBalanced`, `reconciledDiff`) and child `modules` cannot be mutated until an explicit reopen action transitions `status` from `'final'` back to `'review'`.
6. **Zero Shadow Fields & Bounded Payloads**: Every write enforces `keys().hasAll(...)`, `keys().hasOnly(...)`, strict primitive types, string `.size()` limits, `summaryValues.keys().size() <= 60`, `narratives.keys().size() <= 25`, and `lineItems.size() <= 100`.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Fail with PERMISSION_DENIED)
1. **Unauthenticated Read/Write**: Read or write any document with `request.auth == null`.
2. **Unverified Email Write**: Write `satkerProfiles` or `reportPeriods` when `request.auth.token.email_verified == false`.
3. **Identity Spoofing on Create**: Create `reportPeriods` with `ownerId: "victim-uid"` while authenticated as `"attacker-uid"`.
4. **Shadow Ghost Field Injection**: Create `satkerProfiles` with extra `"isAdmin": true` or `"role": "superadmin"` field.
5. **Path ID Poisoning**: Target `reportPeriods/very_long_junk_id_exceeding_128_chars...` or invalid characters (`../etc`).
6. **Orphaned Report Creation**: Create `reportPeriods` pointing to a non-existent or foreign `satkerId`.
7. **Orphaned / Foreign Subcollection Write**: Create `reportPeriods/{foreignId}/modules/calk_lra` under another user's `reportId`.
8. **Client-Forged Timestamp**: Create or update with client-supplied `Date` instead of `request.time`.
9. **Owner Reassignment Attack**: Update `ownerId` on an existing `reportPeriods` or `satkerProfiles` doc.
10. **Terminal State Mutation**: Update `overallProgress` or `modules/calk_neraca` when parent `reportPeriods.status == 'final'`.
11. **Unbounded Array / Resource Exhaustion**: Write `lineItems` with >100 items or `lineItems[0]` as a string instead of a map, or strings >5000 chars.
12. **Blanket List Query Scraping**: Execute `list` on `satkerProfiles` or `reportPeriods` without `where('ownerId', '==', auth.uid)`.
