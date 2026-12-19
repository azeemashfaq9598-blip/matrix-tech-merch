# Matrix Tech & Merch — Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Catalog Integrity**: Only a verified admin (`email_verified == true` and owner email `azeemashfaq9598@gmail.com` OR UID present in `/admins/{uid}`) may create, update, or delete `/products/{productId}` and `/store_settings/{settingId}`.
2. **Order Creation & Integrity**: Customers may place orders without signing in, but ONLY with `status == 'Pending Verification'`, strictly matching `orderId` path variable (`^MTM-[A-Z0-9]{6,12}$`), valid server timestamp (`createdAt == request.time`, `updatedAt == request.time`), positive bounded totals, and exact allowlisted keys.
3. **PII Isolation (Split Collection)**: Customer name, phone/email, street address, delivery notes, transaction ID, and payment proof live exclusively in `/orders/{orderId}` and `/order_proofs/{orderId}` (admin-only `get`/`list`/`update`/`delete`). Public order tracking reads `/order_tracking/{orderId}` by exact unguessable `orderId` ONLY (`allow list: if isAdmin();`), exposing zero PII.
4. **Atomic Sync**: Creating `/order_tracking/{orderId}` or `/order_proofs/{orderId}` requires `existsAfter(/databases/$(database)/documents/orders/$(orderId))` so orphaned records cannot be created.
5. **No Blanket List Scraping**: `/orders`, `/order_tracking`, `/order_proofs`, and `/admins` forbid public `list` queries.
6. **Terminal State Protection**: Once an order reaches `Delivered` or `Cancelled`, only `isAdmin()` may alter status (and non-admins can never update or delete orders).
7. **Resource Bounds & Path Poisoning Guards**: Every string has strict `.size()` caps, every ID matches `^[a-zA-Z0-9_\-]+$` (or `^MTM-[A-Z0-9]{6,12}$`), and `imageUrl`/`imageDataUrl` are strictly capped at `280000` chars.

## 2. The "Dirty Dozen" Attack Payloads
All 12 payloads below must return `PERMISSION_DENIED`:
1. **Shadow Field Injection on Order Create**: `{ ..., isAdmin: true }`
2. **Pre-Confirmed Order Status Bypass**: `{ ..., status: "Confirmed" }`
3. **Spoofed Unverified Admin Email**: `auth.token.email == "azeemashfaq9598@gmail.com"`, `email_verified == false` attempting product create
4. **Non-Admin Product Write**: Regular signed-in or anonymous user writing `/products/item1`
5. **PII Scrape Attempt (`list /orders`)**: Non-admin issuing `getDocs(collection(db, 'orders'))`
6. **PII Get Attempt (`get /orders/MTM-AB12CD34`)**: Non-admin reading another customer's order
7. **Tracking List Enumeration (`list /order_tracking`)**: Non-admin enumerating all tracking summaries
8. **Orphaned Proof Upload**: Creating `/order_proofs/MTM-FAKE1234` without matching `/orders/MTM-FAKE1234` in batch
9. **Path ID Poisoning**: Creating `/products/` with 200-char ID or invalid characters `../admin`
10. **Client Timestamp Forgery**: Creating an order with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`
11. **Value Poisoning on Product Price**: Admin updating `/products/p1` with `price: "free"` or `price: -500`
12. **Self-Assigned Admin Escalation**: User writing `/admins/{ownUid}` to grant themselves admin privileges
