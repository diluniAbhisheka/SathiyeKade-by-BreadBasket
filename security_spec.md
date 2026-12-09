# Sathiye Kade Security Specification

## Roles & Trust Boundaries
- **Unauthenticated Visitor (Demo Mode)**: May read strictly non-PII public market catalog data (`merchantProducts`, `priceUpdates`, `stockReports`, `communityReports`, `shopParking`) to browse Kandy prices. Cannot write any Firestore document and cannot read any `/users/{userId}` document.
- **Authenticated Verified User (`request.auth.token.email_verified == true`)**:
  - Full CRUD on own `/users/{userId}` profile and `/users/{userId}/shoppingList/{itemId}` only.
  - Can create `merchantProducts` and `shopParking` where `ownerUid == request.auth.uid`, and update/delete only documents they own.
  - Can append immutable `priceUpdates`, `stockReports`, and `communityReports` where `authorUid == request.auth.uid` (no PII stored).
- **Admin (`diluni2004@gmail.com` with verified email)**: May moderate/delete public records if needed.

## Invariants & Security Pillars
1. Default-deny catch-all at top of rules (`allow read, write: if false`).
2. Strict document ID validation (`isValidId`) on all single-document ops (`get`, `create`, `update`, `delete`), omitted on `list`.
3. Every write validates exact key sets (`keys().hasAll` + `keys().hasOnly` on create, `affectedKeys().hasOnly` on update).
4. `ownerUid`, `authorUid`, and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must equal `request.time`.
5. Numeric bounds enforced (`price > 0 && price <= 500000`, `quantity > 0 && quantity <= 500`, `totalSpots >= 0 && totalSpots <= 500`, `helpfulCount == 0` on create).
6. PII Isolation: User preferences and shopping lists live strictly under `/users/{userId}` with `isOwner(userId)` enforcement; public community reports never store email addresses or phone numbers.
