# PixelStack Enterprise - Logistics Engine Architecture & Implementation Plan

## 1. Overview
As requested, the integration of Saleor's native shipping logic is insufficient for complex Enterprise-grade pricing requirements (e.g., dynamic weight calculations, postcode-specific rules, pre-paid vs post-paid "پس‌کرایه" logic, fixed percentages, etc.).

Therefore, Saleor's shipping will be relegated to a **Symbolic** role. Saleor will simply have a single standard "Enterprise Courier" method with `0` price (to bypass Saleor validation and keep warehouse allocation working).
The **Real** Logistics Engine will live natively in the Node.js backend.

## 2. Core Components

### A. The Logistics Gateway Interface (`IShippingGateway`)
Just like Payment Gateways, we will build a core registry where every delivery company is implemented as a standard plugin.
- **Methods needed:**
  - `calculateCost(cartInfo, userAddress): { price, isPostPaid, minDays, maxDays }`
  - `validate(cartInfo): boolean` (e.g. weight limits for Tipax vs. Post)
  - `createShipment(orderInfo): { trackingCode, metadata }`
  
### B. The Rule Engine 
A central engine that evaluates all registered shipping methods for a specific cart before returning them to the Unified Cart API. It handles constraints like:
- Max weight limits.
- Banning certain gateways in certain provinces/cities.
- Adding dynamic percentage markups or discounts to the base price of the provider.

### C. The Cart Unified API & Database Metadata 
Instead of hardcoding "Standard" and "Express" in HTTP responses (`cartUnified.controller.ts`), the API will call the Logistics Engine, generate the real list of available methods with exact pricing, and return them.
When a user selects a method like `tipax`:
1. We store `{ deliveryMethodSlug: 'tipax', deliveryCost: 65000, isPostpaid: true }` in our PostgreSQL Cart metadata.
2. During Checkout, we push a single dummy `0` price Shipping method to Saleor.
3. We override the final charged amount to `Saleor Subtotal + deliveryCost` (if not postpaid).
4. All real delivery info (provider, cost, tracking, errors) goes into the Saleor Order `metadata` (visible to user/admin-vip) and `privateMetadata` (system/error logs).

## 3. Implementation Steps (Tasks)

- [ ] **Step 1: Symbolic Saleor Bootstrapper Updates**
      Modify `shipping-bootstrapper.service.ts` to only create a single "Symbolic Enterprise Shipping" method with price 0, ensuring Saleor can allocate stock without blocking checkout. 

- [ ] **Step 2: Create Gateway Interfaces & Engine**
      Create `platform/apps/api/src/services/logistics/engine.ts` with `IShippingProvider` format.
      Create base providers (e.g., `tipax.provider.ts`, `post.provider.ts`, `peyke-motaamed.provider.ts`).

- [ ] **Step 3: Modify Cart Unified Controller**
      Update `buildCartResponse` to fetch from the engine.
      Update `setDeliveryMethod` to validate against the Engine.

- [ ] **Step 4: Update Checkout & Payment Routes**
      In `payment.routes.ts`, override the charging total (Saleor Checkout doesn't know the real shipping price anymore). The amount passed to Zarinpal must be `Saleor Subcart Gross + Node Calculated Shipping Cost`.

- [ ] **Step 5: Admin VIP Synchronization**
      Add the delivery metadata extraction to webhook parsing or Admin VIP endpoints so the dashboard fully interprets the `metadata` instead of looking for Saleor's native shipping cost.

## 4. Execution Readiness
This plan isolates logistics from Saleor's rigid framework, allowing you infinite scalability (like plugging in SnappBox API tomorrow without altering Saleor settings). 

*Waiting for User approval to begin executing Step 1 & 2.*
