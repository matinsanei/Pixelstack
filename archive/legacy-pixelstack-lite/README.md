# Legacy PixelStack Lite (Decommissioned)

> Subsystem: `pixelstack-lite/` monorepo prototype  
> Status: Fully Decommissioned & Retired  
> Active Replacement: PixelStack Enterprise & Artemify Platform Architecture

---

## 1. Overview of PixelStack Lite

`pixelstack-lite` was an experimental, all-in-one lightweight prototype developed during early architectural exploration. It packed multiple platform layers into a single consolidated pnpm workspace:
- `packages/api` (prototype Node.js backend)
- `packages/web` (prototype frontend)
- `packages/admin` (lightweight admin dashboard)
- `packages/cms` (embedded CMS experimental layer)
- `packages/artemis-api` (standalone Artemis prototype)

---

## 2. Reasons for Decommissioning

As the platform advanced to enterprise-grade production requirements, the lite prototype reached the end of its lifecycle:
1. **Multi-Tenancy Requirements:** Artemify requires strict per-tenant cryptographic database isolation, dynamic subdomain routing (`<shop>.artemify.cloud`), and dedicated tenant lifecycle management handled natively by `hub/` and `platform/apps/api`.
2. **Performance Microservices:** The production stack migrated to compiled Rust engines:
   - `saleor-rust` for high-performance commerce.
   - `social-rust` for native high-throughput CMS and Server-Driven UI.
3. **Repository Cleanliness:** Maintaining a duplicate, disconnected monorepo prototype alongside the production `platform/` applications created developer confusion and synchronization overhead.

---

## 3. How to Restore from Git History (If Needed)

The full source code of `pixelstack-lite` is preserved in the repository git history. To inspect or restore any files from this prototype:

```bash
# View the last commit containing pixelstack-lite
git log -n 1 --stat 276dfddc -- pixelstack-lite/

# Restore the entire pixelstack-lite directory to the working tree
git checkout 276dfddc -- pixelstack-lite/

# Or restore a specific package or file
git checkout 276dfddc -- pixelstack-lite/packages/artemis-api/
```
