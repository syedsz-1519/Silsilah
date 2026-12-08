# Firestore Security Specification — DeenTech Animator

## 1. Data Invariants
- Every user profile (`/users/{userId}`) and private PII record (`/users/{userId}/private/info`) is strictly owned by `request.auth.uid == userId` and requires `email_verified == true` for writes.
- Every saved reel (`/users/{userId}/reels/{reelId}`) and brand theme (`/users/{userId}/brandThemes/{brandId}`) MUST carry `ownerId == request.auth.uid` and `id == reelId` (or `brandId`), with alphanumeric/dash/underscore ID validation (`isValidId`).
- All `createdAt` and `updatedAt` timestamps MUST equal `request.time`.
- `createdAt`, `uid`, `id`, and `ownerId` are immutable after creation.

## 2. Adversarial Test Matrix ("Dirty Dozen")
1. **Unauthenticated read on `/users/{uid}/reels/{reelId}`** -> `PERMISSION_DENIED`
2. **Cross-user read on `/users/{otherUid}/private/info`** -> `PERMISSION_DENIED`
3. **Cross-user list on `/users/{otherUid}/reels`** -> `PERMISSION_DENIED`
4. **Unverified email write (`email_verified: false`)** -> `PERMISSION_DENIED`
5. **Identity spoofing (`ownerId: 'attacker'` under victim path)** -> `PERMISSION_DENIED`
6. **Ghost shadow field (`isAdmin: true`) during create** -> `PERMISSION_DENIED`
7. **Shadow field mutation during update** -> `PERMISSION_DENIED`
8. **Mutating immutable `ownerId` or `createdAt` during update** -> `PERMISSION_DENIED`
9. **Spoofed client timestamp (`createdAt != request.time`)** -> `PERMISSION_DENIED`
10. **Oversized `codeSnippet` (> 2000 chars) Denial-of-Wallet payload** -> `PERMISSION_DENIED`
11. **Malformed document ID (`reel/../evil` or > 128 chars)** -> `PERMISSION_DENIED`
12. **Blanket read/write on unmatched paths** -> `PERMISSION_DENIED`
