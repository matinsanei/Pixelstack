# PixelStack Lite — In-Container Frontend Rebuild

## Current Architecture

PixelStack Lite runs as a **single all-in-one Docker container** with:

| Service | Port | Runtime |
|---------|------|---------|
| PostgreSQL 16 | 5432 (internal) | apt |
| Redis | 6379 (internal) | apt |
| MinIO S3 | 9000 (internal) | binary |
| Nginx (reverse proxy) | 80 (exposed) | apt |
| Custom API | 3000 | Node.js |
| Strapi CMS | 1337 | Node.js |
| Web Frontend | 3001 | Node.js (standalone) |
| Artemis API | 3100 | Node.js (tsx) |
| Admin Panel | 4028 | serve (static) |
| Artemis Frontend | 4029 | serve (static) |

Orchestration: **supervisord** manages all processes inside one container.

## The Problem

An AI agent needs to:
1. **Edit** frontend source code (`/app/packages/web/src/`)
2. **Rebuild** the web frontend inside the running container
3. **Restart** the service to reflect changes

### Current Blocker

The production container uses **pruned `node_modules`** (devDependencies removed) to save ~200MB:

```
node_modules/  (1.7GB → ~1.5GB after prune)
├── ✅ express, drizzle-orm, next (runtime)
├── ❌ typescript, tailwindcss, postcss (removed)
├── ❌ vite, esbuild, @swc/core (removed)
└── ❌ drizzle-kit, tsx, @types/* (removed)
```

A `pnpm build` inside the container will **fail** because build dependencies are missing:

```
❌ tailwindcss    — needed by PostCSS pipeline
❌ postcss        — needed by Next.js build
❌ typescript     — needed by tsc
❌ @swc/core      — needed by Next.js SWC compiler
❌ autoprefixer   — needed by PostCSS pipeline
```

### Container Immutability

Docker best practice: containers are disposable, not editable. Current setup violates this by:
- Keeping source files inside the container
- No persistent storage for code changes
- `docker rm` destroys all modifications

---

## Design Requirements

1. **AI can edit source** — frontend source must be accessible for modification
2. **AI can rebuild** — all build tools must be available inside the container
3. **Changes persist** — source modifications survive container restarts
4. **Production stays lean** — non-rebuildable services don't carry build weight
5. **Single container** — architecture must remain all-in-one

---

## Proposed Solutions

### Option A: Full Build Tools in Production Container

Keep all devDependencies in the production image.

| Pros | Cons |
|------|------|
| Simple — just remove the prune step | Image grows from 751MB → ~950MB compressed |
| Works immediately | Carries unused tools in production |
| | Violates "production should be lean" |

**Impact**: ~200MB increase in image size. All build tools (TypeScript, Tailwind, SWC, PostCSS) stay in `node_modules`.

### Option B: Dual-Mode Node Modules

Ship both production and build node_modules, swap at runtime.

```
/app/
├── node_modules/           # prod-only (~1.5GB)
├── node_modules.build/     # full with devDeps (~1.7GB)
```

**Flow:**
1. Normal operation: symlink → `node_modules/`
2. AI triggers rebuild: swap symlink → `node_modules.build/`
3. Rebuild completes: swap back → `node_modules/`

| Pros | Cons |
|------|------|
| Production stays lean most of the time | Doubles node_modules storage (~1.5GB extra) |
| Build tools available on demand | Symlink swap adds complexity |
| | Disk space impact on container |

### Option C: Volume Mount for Source + Build Cache

Mount the web frontend source as a Docker volume. Keep build tools in the image.

```
volumes:
  - ./web-src:/app/packages/web/src      # editable source
  - build-cache:/app/packages/web/.next  # persistent build output
```

| Pros | Cons |
|------|------|
| Source persists outside container | Requires host directory management |
| AI edits reflect immediately | Build tools still needed in image |
| Clean separation of concerns | Slightly more complex Docker setup |

### Option D: Hybrid — Keep Build Dependencies, Prune Only Runtime-Unsafe

Instead of removing all devDependencies, only remove the ones that cause issues in production. Keep the build-essential ones.

**Keep**: `tailwindcss`, `postcss`, `autoprefixer`, `typescript`, `@swc/core`, `@tailwindcss/*`
**Remove**: `vitest`, `jest`, `eslint`, `prettier`, `@types/*`, `drizzle-kit`

| Pros | Cons |
|------|------|
| Minimal image increase (~50-80MB) | Need to maintain a curated list |
| Build works inside container | Some devDeps still present |
| Production stays mostly lean | Risk of accidentally removing needed dep |

---

## Recommendation

**Option D (Hybrid)** is the most practical:

1. **Image stays small** — only ~50-80MB increase (vs 200MB for full)
2. **Build works** — all critical build tools are present
3. **Low complexity** — no symlinks, no dual directories, no volumes
4. **AI workflow**:
   ```
   docker exec pixelstack-lite sh -c '
     cd /app/packages/web
     # edit src/ files...
     pnpm build
     kill -HUP $(cat /var/run/nginx.pid)  # graceful restart
   '
   ```

### Build Dependencies to Keep

```dockerfile
# In deps-prod stage, keep these:
RUN pnpm prune --prod \
    && rm -rf \
        node_modules/.cache \
        node_modules/vitest \
        node_modules/jest \
        node_modules/eslint \
        node_modules/prettier \
        node_modules/drizzle-kit \
        node_modules/rimraf \
        node_modules/@parcel/watcher \
        node_modules/tsc-alias \
        node_modules/tsx
```

### What Stays in Production node_modules

| Package | Size | Why |
|---------|------|-----|
| `tailwindcss` | ~5MB | CSS build pipeline |
| `postcss` | ~2MB | CSS processing |
| `autoprefixer` | ~500KB | CSS vendor prefixes |
| `typescript` | ~32MB | Type checking (optional for build) |
| `@swc/core` | ~70MB | Next.js SWC compiler |
| `@tailwindcss/*` | ~3MB | Tailwind plugins |

Total retained: ~110MB (vs 200MB removed previously)

---

## Container Lifecycle with AI

```
┌─────────────────────────────────────────────┐
│  Running Container (pixelstack-lite)        │
│                                             │
│  supervisord                                │
│  ├── postgresql (port 5432)                 │
│  ├── redis (port 6379)                      │
│  ├── minio (port 9000)                      │
│  ├── custom-api (port 3000)                 │
│  ├── strapi (port 1337)                     │
│  ├── web-frontend (port 3001) ◄── AI edits  │
│  ├── artemis-api (port 3100)                │
│  ├── admin-panel (port 4028)                │
│  ├── artemis-frontend (port 4029)           │
│  └── nginx (port 80)                        │
│                                             │
│  /app/packages/web/src/  ◄── AI modifies    │
│  /app/node_modules/      ◄── build tools    │
│  /app/packages/web/.next ◄── build output   │
└─────────────────────────────────────────────┘

AI Workflow:
  1. docker exec → edit /app/packages/web/src/
  2. cd /app/packages/web && pnpm build
  3. supervisorctl restart web-frontend
  4. Verify: curl http://localhost/health
```

---

## Open Questions

1. **Source persistence**: Should source changes survive `docker restart`? (They do with current setup since files are in the container filesystem, but NOT after `docker rm`)

2. **Hot reload vs cold rebuild**: Is a full `pnpm build` acceptable, or do we need HMR? (HMR requires dev server — not practical in production container)

3. **Multiple frontends**: Does Artemis Frontend also need rebuild capability, or only the main Web Frontend?

4. **AI sandbox**: Should the AI operate inside the container directly (`docker exec`), or through an API that triggers rebuilds?
