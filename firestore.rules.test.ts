/**
 * Phase 0 Security Rules Test Matrix (requires Firebase Emulator Suite to execute locally).
 * Verifies all Dirty Dozen payloads defined in security_spec.md are denied.
 */
export const dirtyDozenCases = [
  { name: 'Identity spoofing on habit create', path: 'users/alice/habits/h1', op: 'create', payload: { ownerId: 'bob' } },
  { name: 'Shadow field on profile', path: 'users/alice/private/profile', op: 'create', payload: { isAdmin: true } },
  { name: 'PII injection on leaderboard', path: 'leaderboard/alice', op: 'create', payload: { email: 'alice@example.com' } },
  { name: 'Unverified email write', path: 'users/alice/habits/h1', op: 'create', payload: { email_verified: false } },
  { name: 'Cross-user private profile read', path: 'users/bob/private/profile', op: 'get', payload: {} },
  { name: 'Oversized habit name (>80 chars)', path: 'users/alice/habits/h2', op: 'create', payload: { name: 'a'.repeat(120) } },
  { name: 'Invalid pointsEarned bounds', path: 'users/alice/logs/2026-01-01_h1', op: 'create', payload: { pointsEarned: 999999 } },
  { name: 'Malformed log date string', path: 'users/alice/logs/bad_h1', op: 'create', payload: { date: 'invalid' } },
  { name: 'Spoofed createdAt timestamp', path: 'users/alice/habits/h3', op: 'create', payload: { createdAt: '2020-01-01' } },
  { name: 'Poisoned document ID (>128 chars)', path: `users/alice/habits/${'x'.repeat(140)}`, op: 'create', payload: {} },
  { name: 'Leaderboard cross-user update', path: 'leaderboard/bob', op: 'update', payload: { totalPoints: 0 } },
  { name: 'Unauthenticated leaderboard read', path: 'leaderboard', op: 'list', payload: { auth: null } },
];
