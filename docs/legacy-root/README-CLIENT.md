# PixelStack — Digital Commerce Platform

![Status](https://img.shields.io/badge/status-in_production-blue?style=flat-square)
![License](https://img.shields.io/badge/license-proprietary-red?style=flat-square)

**PixelStack** is a production e-commerce platform supporting B2B and B2C sales,
with online payment, content-managed storefront pages, and standard production
operations (caching, backups, monitoring endpoints).

This document is a business-level overview. Technical implementation details are
intentionally omitted.

---

## 1. What the platform does

| Capability | Description |
| :--- | :--- |
| **Storefront** | Product catalog, search and filtering, product pages, marketing sections (e.g. campaigns, featured products) |
| **Cart & checkout** | Multi-step checkout: address → verification → delivery → payment |
| **Payments** | Online payment via Iranian PSP gateway + Cash on Delivery (COD) |
| **Content management** | Marketing team can compose and update pages without code changes |
| **Admin panel** | Order management, product/commerce oversight, payment reconciliation view |
| **Media** | Central object storage for product and content images |

---

## 2. High-level architecture (simplified)

```
Customers → Storefront → API layer → Commerce engine + CMS
                              ↓
                     Database / Cache / Object storage
```

- **Storefront:** server-rendered web application.
- **API layer:** central backend that orchestrates commerce, content, payments, and caching.
- **Commerce engine:** product, cart, order and pricing logic.
- **CMS:** content and page composition.
- **Infrastructure:** relational database with read replicas, distributed cache,
  object storage, edge routing with TLS, and a multi-layer page cache.

> Deployment is container-based on Linux infrastructure with standard
> health checks per service.

---

## 3. Operational characteristics

| Area | Status |
| :--- | :--- |
| Automated backups (database) | Enabled, restore procedure verified |
| Health checks per service | Enabled (`/health`) |
| Caching (application + HTTP layer) | Enabled |
| Rate limiting (auth and public routes) | Enabled |
| Payment reconciliation job | Runs on a schedule; failed cases are queued for manual review |
| TLS (HTTPS) | Enabled at the edge; automatic certificate provisioning |
| Access control for ops tools | Tiered (standard login / login + second factor for sensitive tools) |

Performance targets are validated per release (homepage, search, checkout).
Exact figures depend on hosting capacity and are shared in the deployment report.

---

## 4. Roles

| Role | Access |
| :--- | :--- |
| Customer | Storefront, account, orders |
| Content operator | CMS page and media management |
| Shop administrator | Admin panel: orders, payments, catalog oversight |
| Platform operator | Infrastructure operations (restricted) |

---

## 5. Configuration & credentials

All secrets and environment-specific values are provisioned at deployment time
and are **never included in this document**.

| Item | Value |
| :--- | :--- |
| Database credentials | `xxxx` |
| Cache credentials | `xxxx` |
| Object-storage credentials | `xxxx` |
| Payment gateway credentials | `xxxx` |
| SMS provider credentials | `xxxx` |
| Auth / session secrets | `xxxx` |
| Admin / service passwords | `xxxx` |
| Webhook shared secrets | `xxxx` |
| Cache revalidation secret | `xxxx` |
| Server addresses / IPs | `xxxx` |
| Internal service URLs | `xxxx` |

Default credentials are rotated during commissioning. No default password is
valid in production.

---

## 6. Handover scope

Included:

- Storefront, API, admin panel, CMS content model
- Payment integration (gateway + COD) with reconciliation
- Deployment scripts and operations runbook
- Backup/restore procedure

Not included / out of scope for this document:

- Internal source-code architecture and proprietary implementation details
- Infrastructure topology, host inventory, and network layout
- Third-party cost items (hosting, SMS volume, gateway fees, certificates)

---

## 7. Legal

Proprietary software. All rights reserved.

Distribution, reproduction, or reverse engineering without written authorization
is prohibited.

© PixelStack Development Group. All rights reserved.
