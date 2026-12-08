# Firestore Security Specification — IIFL Samasta Finance (Permanent Cloud DB + Unified Auth)

## Phase 0: Data Invariants

| Collection | Visibility | Create | Update | Delete | Immutable Fields | Terminal States |
|---|---|---|---|---|---|---|
| `/admins/{adminId}` | Admin-only (`isAdmin()`) | Admin-only | Denied | Admin-only | `uid`, `email`, `createdAt` | N/A |
| `/userProfiles/{userId}` | Owner (`userId == auth.uid`) or Admin | Owner (`role != 'HO'` unless Admin) | Owner (`name`, `branchId`, `updatedAt`) or Admin | Admin-only | `ownerId`, `createdAt` | N/A |
| `/branches/{branchDocId}` | Owner (`resource.data.ownerId == auth.uid`) or Admin | Verified auth user (`ownerId == auth.uid`) | Owner/Admin (`name`, `address`, `lat`, `lng`, `radiusKm`, `status`, `updatedAt`) | Owner or Admin | `ownerId`, `branchId`, `createdAt` | N/A |
| `/customers/{accountNumber}` | Owner or Admin (PII isolated) | Verified auth user (`ownerId == auth.uid`) | Owner/Admin (`phone`, `address`, `collectedAmount`, `collectionStatus`, `officerId`, `officerName`, `visitStatus`, `updatedAt`) | Admin-only | `ownerId`, `accountNumber`, `customerId`, `createdAt` | N/A |
| `/payments/{paymentId}` | Owner or Admin | Verified auth user (`ownerId == auth.uid`) | Owner/Admin (`receiptStatus`, `depositStatus`, `updatedAt`) when not `Reconciled` | Owner (if not `Reconciled`, supports reversal) or Admin | `ownerId`, `paymentId`, `receiptNumber`, `accountNumber`, `amount`, `createdAt` | `Reconciled` (locked against non-admin mutation/deletion) |
| `/visits/{visitId}` | Owner or Admin | Verified auth user (`ownerId == auth.uid`) | Owner/Admin (`roadDistanceKm`, `travelTimeMin`, `visitStatus`, `remarks`, `updatedAt`) | Owner or Admin | `ownerId`, `visitId`, `officerId`, `accountNumber`, `createdAt` | N/A |
| `/mobileFieldEvents/{eventId}` | Owner or Admin | Verified auth user (`status == 'Synced'`) | Owner (`Synced`->`Processed`->`Completed`) or Admin | Owner (not `Completed`) or Admin | `ownerId`, `eventType`, `branchId`, `officerId`, `customerId`, `createdAt` | `Completed` |
| `/operationalSnapshots/{snapshotId}` | Owner or Admin | Verified auth user (`status == 'Active'`) | Owner (not `Archived`) or Admin | Owner (not `Archived`) or Admin | `ownerId`, `category`, `createdAt` | `Archived` |

## Bootstrapped Administrator
- `request.auth.token.email == 'manuranganath19@gmail.com' && request.auth.token.email_verified == true`
- Or verified existence of `/admins/$(request.auth.uid)`

## Dirty Dozen Attack Payloads (Must All Be Denied)
1. Unauthenticated read/write on `/customers`, `/payments`, `/visits`, or `/branches`.
2. Unverified email token (`email_verified == false`) attempting to create a payment or branch.
3. Spoofed `ownerId` on `/payments/{id}` or `/customers/{accountNumber}` creation.
4. Cross-user PII read (IDOR): User A reading User B's `/customers/{accountNumber}` or `/userProfiles/{uid}`.
5. Broad list scraping without `ownerId == request.auth.uid` filter.
6. Self-promotion: Non-admin setting `role: 'HO'` on `/userProfiles/{uid}`.
7. Ghost/Shadow fields: Adding `isApprovedOverride: true` to `/payments/{id}` or `/visits/{id}`.
8. Immutable field tampering: Changing `amount` or `receiptNumber` or `createdAt` on an existing `/payments/{id}`.
9. Forged timestamps: Sending client `createdAt` != `request.time`.
10. Terminal state bypass: Non-admin deleting or modifying a `Reconciled` payment receipt.
11. Negative or oversized numeric poisoning: `amount: -500`, `roadDistanceKm: 99999`, `radiusKm: 5000`.
12. Malformed path IDs / oversized strings: `visitId: "../admins/x"` or `remarks.size() > 500`.
