# Historical Frontend Optimizations (Retrospective)

> Subsystem: Next.js Storefront (`platform/apps/web`)  
> Scope: Optimization Logs from Early Development Sprints  
> Status: Historical Reference

---

## 1. Key Engineering Milestones

During the initial development phases of the Next.js storefront, several key architectural challenges were addressed:

### 1.1 Mixed Content & Reverse Proxy Ingress
- **Challenge:** Storefront containers running inside Docker saw internal HTTP traffic from Traefik and Nginx, occasionally causing Next.js to construct HTTP redirect URLs and asset links.
- **Resolution:** Ingress headers (`X-Forwarded-Proto: https`, `X-Forwarded-Host`) were enforced across HAProxy, Varnish, and Nginx, ensuring all generated links use strict HTTPS.

### 1.2 Multi-Layer Caching Pipeline
- Implemented static asset caching via Nginx (`max-age=31536000, immutable`).
- Varnish caching configured for public SSR pages with instant cache PURGE on product update webhooks.
- Incremental Static Regeneration (ISR) tuned to 300 seconds for product details pages.

### 1.3 UI Responsiveness and Mobile Hardening
- Resolved Safari mobile viewport height issues (`dvh` units).
- Product card grid layout virtualization to prevent DOM bloat during large catalog browsing.
- Strict touch gesture lane isolation to prevent scrolling interference with modals and drawers.

---

## 2. Current Frontend Stack

- **Runtime:** Next.js 16 App Router with React 19.
- **Bundler:** Turbopack for ultra-fast compilation.
- **State Management:** Server Components for zero-bundle data fetching + lightweight React hooks for client interactivity.
