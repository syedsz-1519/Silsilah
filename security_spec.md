# Firestore Security Specification — Silsilah Studio

## 1. Data Invariants
- Every user profile (`/users/{userId}`) and private PII record (`/users/{userId}/private/info`) is strictly owned by `request.auth.uid == userId` and requires `email_verified == true` for writes.
- Every saved reel (`/users/{userId}/reels/{reelId}`), brand theme (`/users/{userId}/brandThemes/{brandId}`), export preset (`/users/{userId}/exportPresets/{presetId}`), chat thread (`/users/{userId}/chatThreads/{threadId}`), research report (`/users/{userId}/researchReports/{reportId}`), and media generation record (`/users/{userId}/mediaGenerations/{genId}`) MUST carry `ownerId == request.auth.uid` and matching `id`, with `isValidId` enforcement and strict key/range validation.
- Every chat message (`/users/{userId}/chatThreads/{threadId}/messages/{messageId}`) MUST verify parent thread existence and ownership via `get(...)` ("Master Gate") and match `threadId == threadId` and `ownerId == request.auth.uid`.
- Research reports enforce terminal state locking: once `status` reaches `'completed'` or `'failed'`, no subsequent update can alter the finalized report.
- All `createdAt` and `updatedAt` timestamps MUST equal `request.time`, and `createdAt`, `uid`, `id`, and `ownerId` are immutable after creation.

## 2. Adversarial Test Matrix ("Dirty Dozen")
1. **Unauthenticated read on `/users/{uid}/reels/{reelId}`** -> `PERMISSION_DENIED`
2. **Cross-user read on `/users/{otherUid}/private/info`** -> `PERMISSION_DENIED`
3. **Cross-user list on `/users/{otherUid}/chatThreads`** -> `PERMISSION_DENIED`
4. **Unverified email write (`email_verified: false`)** -> `PERMISSION_DENIED`
5. **Identity spoofing (`ownerId: 'attacker'` under victim path)** -> `PERMISSION_DENIED`
6. **Orphaned chat message pointing to nonexistent parent thread** -> `PERMISSION_DENIED`
7. **Shadow field mutation during thread update** -> `PERMISSION_DENIED`
8. **Mutating finalized research report after `status == 'completed'`** -> `PERMISSION_DENIED`
9. **Spoofed client timestamp (`createdAt != request.time`)** -> `PERMISSION_DENIED`
10. **Oversized `reportMarkdown` (> 40,000 chars) Denial-of-Wallet payload** -> `PERMISSION_DENIED`
11. **Malformed document ID (`thread/../evil` or > 128 chars)** -> `PERMISSION_DENIED`
12. **Blanket read/write on unmatched paths** -> `PERMISSION_DENIED`
