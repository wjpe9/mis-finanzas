# Security Specification & Invariants — Bóveda Personal Finance

## 1. Data Invariants
1. **Strict Ownership**: Every document under `/users/{userId}`, `/users/{userId}/transactions/{transactionId}`, and `/users/{userId}/budgets/{categoryId}` belongs exclusively to `userId`. Only an authenticated, email-verified user with `request.auth.uid == userId` may read, list, create, update, or delete.
2. **Identity Integrity**: `uid` (on `UserProfile`) and `ownerId` (on `Transaction` and `Budget`) must strictly match `request.auth.uid` and the path `{userId}`, and are immutable after creation.
3. **Positive Bounded Amounts**: `Transaction.amount`, `Budget.limitAmount`, and `UserProfile.monthlyGoal` must be numbers within `(0, 100000000]` (and `>= 0` for `monthlyGoal`).
4. **Strict Schemas & Shadow Field Rejection**: All writes must satisfy `keys().hasAll(...) && keys().hasOnly(...)` on create and `affectedKeys().hasOnly(...)` on update.
5. **Temporal Integrity**: `createdAt` and `updatedAt` must equal `request.time` on create; `createdAt` is immutable on update and `updatedAt == request.time`.
6. **Path Variable Hardening**: Every single-document operation validates `isValidId()` (`^[a-zA-Z0-9_-]+$`, `<= 128` chars).

## 2. Dirty Dozen Attack Payloads (All Must Yield PERMISSION_DENIED)
1. **Unauthenticated Read/Write**: Read `/users/u1/transactions/t1` with `auth == null`.
2. **Unverified Email Write**: Create transaction as `u1` with `email_verified: false`.
3. **Cross-User Read**: `u2` reads `/users/u1/transactions/t1`.
4. **Cross-User List Scraping**: `u2` lists `/users/u1/transactions` or omits `where('ownerId', '==', uid)`.
5. **Identity Spoofing on Create**: `u1` creates transaction under `/users/u1/transactions/t1` with `ownerId: "u2"`.
6. **Shadow Field Injection**: `u1` creates transaction with extra key `isAdmin: true`.
7. **Ghost Field on Update**: `u1` updates transaction adding `source: "hacked"` or `isAdmin: true`.
8. **Immutable Field Mutation**: `u1` updates `createdAt` or `ownerId` on an existing transaction.
9. **Client Timestamp Forgery**: `u1` creates transaction with `createdAt` set to a past client timestamp instead of `request.time`.
10. **Negative / Zero / Infinite Amount Poisoning**: `u1` creates transaction with `amount: -500` or `amount: 0`.
11. **Oversized Note DoW Attack**: `u1` creates transaction with `note` of 5,000 characters (`> 120`).
12. **Path ID Poisoning**: `u1` creates transaction with `transactionId` containing spaces or `> 128` characters.
