# Vendored `ogl@1.0.11` (exact npm tarball `src/`, byte-identical)

Why vendored: the workspace was installed with pnpm 10 but the system pnpm is 9
(store-format mismatch), so `pnpm add ogl` cannot run right now. `package.json`
already declares `"ogl": "^1.0.11"` — the next `pnpm install` with pnpm 10 will
link the real package.

Until then, `vite.config.mjs` aliases `ogl` here so the build works identically.
Ferrofluid (`src/components/backgrounds/`) imports { Renderer, Program, Mesh,
Triangle } from 'ogl' — all present in `./index.js`.

To replace with the real package later: `pnpm add ogl@^1.0.11`, delete this
directory, and remove the `ogl` alias from `vite.config.mjs`.
