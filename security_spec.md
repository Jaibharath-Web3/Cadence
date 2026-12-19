# Cadence Firestore Security Specification

## Data Invariants
1. **Identity Isolation**: Private profile data (`/users/{userId}/private/profile`), habits (`/users/{userId}/habits/{habitId}`), and logs (`/users/{userId}/logs/{logId}`) are strictly readable and writable only by the authenticated owner (`request.auth.uid == userId`).
2. **Email Verification**: All writes require `request.auth.token.email_verified == true`.
3. **PII Split Isolation**: `/leaderboard/{userId}` NEVER stores `email`, phone numbers, or addresses. Only `displayName`, numeric stats, and `plan` are public-readable by authenticated users.
4. **Immutable Ownership & Temporal Integrity**: `ownerId` and `createdAt` cannot change on update. `createdAt` (on create) and `updatedAt` (on create/update) must equal `request.time`.
5. **Strict Schema & Bounds**: Every create validates required keys (`hasAll`) and allowed keys (`hasOnly`), and every update validates via `isValid[Entity]()` and `affectedKeys().hasOnly(...)`. Every string has an explicit `.size()` bound.
6. **Path Hardening**: All document ID variables (`userId`, `habitId`, `logId`) match `^[a-zA-Z0-9_\-]+$` with max length 128 on single-document operations.
7. **Referential Integrity**: Creating a `HabitLog` requires the referenced parent habit document to exist in `/users/{userId}/habits/{habitId}` (or be created in the same batch via `existsAfter`).

## Dirty Dozen Adversarial Payloads
1. **Identity Spoofing on Habit Create**: `ownerId: "victim-uid"` by `attacker-uid` -> `PERMISSION_DENIED`.
2. **Shadow Field Injection on Profile**: Adding `isAdmin: true` to `/users/{uid}/private/profile` -> `PERMISSION_DENIED`.
3. **PII Leak into Leaderboard**: Adding `email: "test@example.com"` to `/leaderboard/{uid}` -> `PERMISSION_DENIED`.
4. **Unverified Email Write**: Auth token with `email_verified: false` attempting habit create -> `PERMISSION_DENIED`.
5. **Cross-User Profile Read**: `userA` reading `/users/userB/private/profile` -> `PERMISSION_DENIED`.
6. **Oversized Habit Name**: `name` of 500 characters -> `PERMISSION_DENIED`.
7. **Negative Points Manipulation**: `points: -100` or `pointsEarned: 999999` -> `PERMISSION_DENIED`.
8. **Invalid Date Format in Log**: `date: "not-a-date"` -> `PERMISSION_DENIED`.
9. **Immutable Timestamp Tampering**: `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time` -> `PERMISSION_DENIED`.
10. **ID Poisoning Attack**: `habitId` containing spaces, slashes, or 200 chars -> `PERMISSION_DENIED`.
11. **Leaderboard Hijack**: `userA` updating `/leaderboard/userB` -> `PERMISSION_DENIED`.
12. **Blanket Unauthenticated Read**: Unauthenticated client listing `/leaderboard` or `/users/{uid}/habits` -> `PERMISSION_DENIED`.
