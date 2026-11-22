# Legacy Strapi CMS (Decommissioned)

> Subsystem: Strapi Headless CMS  
> Status: Fully Decommissioned & Purged  
> Active Replacement: `social-rust` Core Service

---

## 1. Overview of Historical Deployment

In early platform iterations, PixelStack utilized Strapi Enterprise (running on Node.js, exposed internally on port `:1337`) as the primary content management system. Strapi provided:
- GUI-driven content type modeling (articles, banners, page layouts, navigations).
- Administrative role-based access control (RBAC).
- REST and GraphQL endpoints consumed by the Custom API BFF.

---

## 2. Reasons for Decommissioning

As PixelStack evolved into the Artemify multi-tenant marketplace platform, third-party Node.js CMS engines introduced severe operational bottlenecks:
1. **High Memory Footprint:** Strapi required 1.0 GB to 1.5 GB of RAM per instance, creating unacceptable resource overhead on single-server and high-density multi-tenant nodes.
2. **Schema Migration Complexity:** Dynamic schema updates across dynamically provisioned tenant shops were difficult to coordinate with Strapi's filesystem-based and database-backed model declarations.
3. **Throughput and Latency Bottlenecks:** Node.js event-loop contention degraded response times during flash sales and traffic surges.

---

## 3. Active Architecture Replacement

Content management and dynamic layout resolution have transitioned completely into `social-rust`:
- Compiled, native Rust service operating within a lightweight memory footprint (~100 MB).
- High-concurrency Tokio asynchronous execution engine.
- Sub-millisecond page layout and banner delivery directly via gRPC and REST.
- Native integration with Artemis Server-Driven UI (SDUI).

For current CMS architecture, consult [`docs/architecture/social-rust-cms.md`](file:///home/matin/Desktop/dev/PixelStack-Enterprise/docs/architecture/social-rust-cms.md).
