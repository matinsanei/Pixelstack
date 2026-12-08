# Historical Backend & Database Migrations (Retrospective)

> Subsystem: Custom API BFF & PostgreSQL Persistence Layer  
> Scope: Transition from Document Store (MongoDB) to Relational Engine (PostgreSQL / Drizzle)  
> Status: Historical Reference

---

## 1. The Migration from MongoDB to PostgreSQL

In the earliest prototypes, PixelStack explored MongoDB with Mongoose for user accounts and product metadata. This was decommissioned due to foundational e-commerce requirements:
1. **Financial ACID Transactions:** E-commerce carts, inventory reservations, and gateway payments required strict multi-table relational ACID guarantees with deterministic row-level locking (`FOR UPDATE`).
2. **Catalog Relational Joins:** Materialized views requiring complex joins across products, variants, channel listings, and attribute values were impractical in a document store.
3. **Data Integrity:** Strict foreign keys and cascading constraints were essential to prevent orphaned cart items and order discrepancies.

---

## 2. Adoption of Drizzle ORM and Dual Connection Pools

PixelStack transitioned to PostgreSQL 16 managed by Drizzle ORM:
- **Zero-Overhead Query Construction:** Compiled TypeScript queries without runtime ORM overhead.
- **Dual Connection Pool Architecture:**
  - Write pool (`db`): Connects to PgBouncer in transaction mode for primary mutations.
  - Read replica pool (`readDb`): Direct connections to read replicas for high-throughput queries.
- **Convergent Boot Migrations:** Custom convergent runner (`migrate.ts`) executes at startup, ensuring database schemas match code contracts idempotently.

For current implementation, see [`docs/ecommerce/cart-system.md`](file:///home/matin/Desktop/dev/PixelStack-Enterprise/docs/ecommerce/cart-system.md) and [`MEMORY.md`](file:///home/matin/Desktop/dev/PixelStack-Enterprise/MEMORY.md).
