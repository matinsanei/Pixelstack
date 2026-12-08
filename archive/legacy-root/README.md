# Legacy Root Artifacts (Retrospective)

> Scope: Early Conceptual Documents, Pitch Decks, and Initial System Designs  
> Status: Historical Reference

---

## 1. Overview of Archived Artifacts

During the initial conceptualization of PixelStack (late 2025 through early 2026), preliminary architectural proposals and investor briefs were maintained in the repository root:
- **Investor Presentations & Briefs:** Outlining market positioning and early B2B/B2C commerce opportunities.
- **Single-Container Prototypes:** Theoretical designs for collapsing the architecture into single monolithic containers.
- **RAM Sizing Studies:** Calculations verifying system stability within low-memory cloud VPS environments.

---

## 2. Superseded Concepts

All early hypothetical systems (such as Worcester/Worpen or browser-evaluated dynamic scripts) have been formally deprecated. The platform is codified as a production-grade multi-tenant architecture powered by:
- Next.js 16 storefront (`platform/apps/web`)
- Node.js BFF cluster (`platform/apps/api`)
- Saleor-Rust commerce engine (`saleor-rust`)
- Social-Rust content and feed engine (`social-rust`)
- Artemis WebAssembly plugin sandbox (`plugin-guard`)
- Traefik edge ingress and TLS termination (`traefik`)

For active production documentation, see [`docs/`](file:///home/matin/Desktop/dev/PixelStack-Enterprise/docs/README.md).
