# Social-Rust Core CMS Architecture

> Service: `social-rust`  
> Ecosystem: PixelStack Enterprise / Artemify Platform  
> Status: Active Core Service (Replaced Strapi and Payload CMS)

---

## 1. Architectural Evolution

Content management in PixelStack underwent three key generations:
1. **Generation 1 (Strapi Enterprise):** Node.js headless CMS. Provided rapid GUI-based content modeling but suffered from high memory consumption (~1 GB RAM), slow startup times, and complex database migrations across multi-tenant deployments.
2. **Generation 2 (Payload CMS 3):** TypeScript/Next.js-based CMS. Offered code-first schema definitions but remained bound to Node.js event-loop overhead and memory scaling limits under high-density multi-tenancy.
3. **Generation 3 (Social-Rust Core):** A compiled, native Rust service (`social-rust`). Integrates content management, Server-Driven UI (SDUI) component layouts, social feeds, user interactions, and moderation within a single high-performance engine.

Both Strapi and Payload CMS have been **completely decommissioned and purged from the repository**.

---

## 2. Core Responsibilities

`social-rust` exposes high-throughput REST and gRPC endpoints to the `custom-api` BFF and Next.js storefront:

### 2.1 Server-Driven UI (SDUI) & Layouts
- Stores dynamic page block hierarchies, hero sections, banner carousels, and component configurations.
- Delivers pre-compiled layout trees directly to Next.js SSR and client render engines with sub-millisecond retrieval latencies.

### 2.2 Feed and Recommendation Engine
- Manages high-concurrency feeds, merchant updates, product discoveries, and community interactions.
- Backed by native asynchronous storage drivers and in-memory caches.

### 2.3 Social Moderation & Takedown
- Real-time moderation endpoints for message filtering, space takedown, and user reporting.
- Integrated with Admin VIP (`platform/apps/admin-vip`) for administrative auditing.

---

## 3. Security and Authentication Model

Implemented in backend hardening round 2 (commit `de37790d`):

### 3.1 gRPC Service Authentication
Internal communication between `custom-api` and `social-rust` uses authenticated gRPC channels:
- Service calls present a cryptographically verified shared authorization header or mutual internal token.
- Unauthenticated RPC calls are rejected at the transport layer before invoking handler logic.

### 3.2 JWT Signature Validation
Historical implementations parsed JWT tokens for `sub` user identification without cryptographic signature validation. This vulnerability was fully remediated:
- `parse_jwt_user_id()` validates cryptographic HMAC/RSA signatures against platform shared secrets.
- Expired, tampered, or forged tokens are rejected immediately.

### 3.3 Log Hygiene and Sanitization
- Input sanitization on user-generated content and events prevents stored XSS and injection attacks.
- Sensitive credentials, payment data, and authorization headers are scrubbed from production stdout logs (`LOG_LEVEL=info`).

---

## 4. Integration with Artemis Extensibility

`social-rust` collaborates directly with the Artemis engine:
- SDUI layout trees returned by `social-rust` reference Artemis component IDs.
- Storefront renderers fetch verified WebAssembly component binaries or native React blocks, avoiding dynamic browser code execution (`new Function()` is deprecated).
