# ChatarraApp Security Specification (Payload-First TDD)

## 1. Data Invariants
1. **Owner Isolation**: Every business record (`settings`, `materials`, `contacts`, `transactions`, `items`, `expenses`) must carry `ownerId == request.auth.uid` on create and remain immutable on update.
2. **PII Protection**: `users/{userId}` and `contacts/{contactId}` contain emails, phone numbers, document IDs, and addresses; reads and lists are strictly limited to `ownerId == request.auth.uid` or verified admin.
3. **No Self-Assigned Admin**: Users registering in `users/{userId}` cannot assign `role: "admin"` unless their verified email is the bootstrapped admin email (`evinmarketonline@gmail.com` with `email_verified == true`).
4. **Master Gate on Line Items**: Subcollection `transactions/{transactionId}/items/{itemId}` can only be read/created by verifying the parent transaction exists and belongs to the requester (`get()` or `getAfter()` for atomic batch creation).
5. **Immutable Financial History & Terminal Locking**: Once a transaction status is set to `anulada`, no further client updates are permitted (except admin). Receipt numbers, types, totals, and timestamps (`createdAt`) cannot be spoofed or altered after creation.
6. **Strict Schema & Bounds**: Every string field enforces explicit `.size()`, every numeric weight/price/amount enforces non-negative bounds (`>= 0` and reasonable upper limits), and `hasOnly` blocks shadow/ghost fields.
7. **Temporal Integrity**: `createdAt == request.time` on create and `updatedAt == request.time` on update.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read on `/materials`
2. Unauthenticated write to `/transactions/tx-1`
3. User A creating `/materials/mat-1` with `ownerId: "userB"`
4. User A updating `/users/userA` with `role: "admin"` (privilege escalation)
5. Creating `/users/userA` with unverified email spoofing admin role
6. Creating `/transactions/tx-1` with ghost field `isVerified: true` (shadow field)
7. Updating `/materials/mat-1` with `buyPriceUsd: -5` (negative price poisoning)
8. Updating `/transactions/tx-1` when `existing().status == "anulada"` (terminal lock bypass)
9. Creating `/transactions/tx-1/items/item-1` pointing to nonexistent parent `tx-999` (orphaned line item)
10. Creating `/materials/id_with_spaces_and_$$$` (ID poisoning)
11. Listing `/contacts` without `where('ownerId', '==', uid)` filter (blanket read)
12. Creating `/expenses/exp-1` with spoofed past `createdAt` timestamp instead of `serverTimestamp()`
