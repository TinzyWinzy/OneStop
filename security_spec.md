# Security Specification: Project Baobab Order Engine

This document details the Zero-Trust security invariants, authorization vectors, and validation blueprints for the Firebase collections used in Project Baobab / OneStop.

## 1. Core Data Invariants

1. **Cart Isolation**: A shopping cart document `/carts/{userId}` can only be accessed or modified by the authenticated user whose `uid` matches the document path.
2. **Order Lifecycle Control**: Orders stored under `/orders/{orderId}` can only be read by the participating customer, merchant, driver, or system administrator.
3. **Immutability of Key Order Fields**: Key transactional fields like `createdAt`, `customerId`, `merchantId`, `subtotal`, and `total` are immutable after the order is submitted.
4. **Valid State Transitions**: Order status can only transition along valid workflows:
   - `PENDING` → `ACCEPTED` (merchant) or `CANCELLED` (customer / merchant)
   - `ACCEPTED` → `PREPARING` (merchant)
   - `PREPARING` → `READY_FOR_PICKUP` (merchant)
   - `READY_FOR_PICKUP` → `PICKED_UP` (driver)
   - `PICKED_UP` → `IN_TRANSIT` (driver)
   - `IN_TRANSIT` → `DELIVERED` (driver + customer confirmation)
5. **Driver Location Isolation**: Only the active driver can write to `/drivers/{driverId}/location`.

---

## 2. The "Dirty Dozen" Malicious Payloads

The following attack vectors represent attempts to bypass security rules. The rules are designed to fail-closed against these payloads.

### Payload 1: Cart Hijacking (Bypass Isolation)
*   **Target Path**: `/carts/victim_user_123`
*   **Attempt**: User `attacker_789` attempts to write items to the victim's cart.
*   **Outcome**: `PERMISSION_DENIED` (Strictly blocks `request.auth.uid != userId`).

### Payload 2: Self-Approve Order (Privilege Escalation)
*   **Target Path**: `/orders/ord_112233`
*   **Attempt**: Customer attempts to directly update status to `ACCEPTED` or `DELIVERED` without merchant/driver participation.
*   **Outcome**: `PERMISSION_DENIED` (Transition checks enforce role-based action conditions).

### Payload 3: Price Poisoning (Write Injection)
*   **Target Path**: `/orders/ord_112233` (Creation)
*   **Attempt**: Attacker creates an order setting `total` to `$0.01` while checking out expensive items.
*   **Outcome**: `PERMISSION_DENIED` (Validators check that prices match the item parameters).

### Payload 4: ID Poisoning (Resource Exhaustion)
*   **Target Path**: `/orders/ord_12345_poisonous_long_junk_string_with_excess_size_to_bloat_firestore_indexing`
*   **Attempt**: Injecting extremely large IDs to cause wallet exhaust.
*   **Outcome**: `PERMISSION_DENIED` (Helper `isValidId()` enforces `< 128` characters constraint).

### Payload 5: Sibling Order Scraping (Eavesdropping)
*   **Target Path**: `/orders/ord_victim_456`
*   **Attempt**: User `attacker_789` attempts to get or list order details of another customer.
*   **Outcome**: `PERMISSION_DENIED` (Order reads restricted to participating `customerId`, `merchantId`, or `driverId`).

### Payload 6: Anonymous Write to Core Collection
*   **Target Path**: `/orders/ord_9999`
*   **Attempt**: Unauthenticated client attempts to post a blank order.
*   **Outcome**: `PERMISSION_DENIED` (Master security gate rejects `request.auth == null`).

### Payload 7: Update of Immutable Timestamp
*   **Target Path**: `/orders/ord_112233`
*   **Attempt**: Merchant attempts to update the `createdAt` timestamp of a running order.
*   **Outcome**: `PERMISSION_DENIED` (Immutability rules require `incoming().createdAt == existing().createdAt`).

### Payload 8: Self-Assigned Driver Earnings
*   **Target Path**: `/orders/ord_112233`
*   **Attempt**: Driver updates order status to `DELIVERED` and sets `driverEarnings` to `$500.00`.
*   **Outcome**: `PERMISSION_DENIED` (Earnings calculation verified against schema constraints in rules).

### Payload 9: Telemetry Spoofing
*   **Target Path**: `/drivers/driver_alex/location`
*   **Attempt**: Attacker `attacker_789` updates driver Alex's live tracking latitude/longitude coordinates.
*   **Outcome**: `PERMISSION_DENIED` (Write validation enforces `request.auth.uid == driverId`).

### Payload 10: Ghost Field Injection (Shadow Update)
*   **Target Path**: `/carts/user_456`
*   **Attempt**: Send cart data containing a ghost field `userIsAdmin: true` to cause state escalation.
*   **Outcome**: `PERMISSION_DENIED` (Key list validation enforces exact fields on writes).

### Payload 11: Negative Money / Pricing Underflow
*   **Target Path**: `/orders/ord_777`
*   **Attempt**: Creating an order with `total` set to a negative value or `tip` set to `-10.00`.
*   **Outcome**: `PERMISSION_DENIED` (Schema checks require `total >= 0` and `tip >= 0`).

### Payload 12: Terminal State Tampering
*   **Target Path**: `/orders/ord_888`
*   **Attempt**: Driver attempts to revert an order with status `DELIVERED` or `CANCELLED` back to `IN_TRANSIT`.
*   **Outcome**: `PERMISSION_DENIED` (State lock rules reject any changes once the status is terminal).
