// Regression test for the /api/hub/apply 500 (Oct 2026):
// `const { eq } = await import('drizzle-orm')` INSIDE a handler shadows the
// top-level `eq` for the WHOLE function scope (TDZ) — every use before that
// line throws `ReferenceError: Cannot access 'eq' before initialization`.
// tsc does NOT catch it (valid shadowing), so we forbid the pattern: any
// identifier that is statically imported at the top of a module must never
// be re-declared via a dynamic import in the same file.
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

function* walk(dir: string): Generator<string> {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === "__tests__") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else if (/\.(ts|js)$/.test(entry.name)) yield full;
  }
}

describe("no dynamic-import shadowing of static imports", () => {
  it("no file re-declares a statically-imported name via await import", () => {
    const offenders: string[] = [];
    for (const file of walk(SRC)) {
      const src = fs.readFileSync(file, "utf8");
      // Top-level static bindings: import { a, b } ..., import x ..., import * as ns ...
      const statics = new Set<string>();
      for (const m of src.matchAll(/^import\s+(?:(\w+)\s*,)?\s*\{([^}]*)\}\s*from/gm)) {
        if (m[1]) statics.add(m[1]);
        for (const n of (m[2] || "").split(",")) {
          const name = n.trim().split(/\s+as\s+/).pop()!.trim();
          if (name) statics.add(name);
        }
      }
      for (const m of src.matchAll(/import\s+(\w+)\s+from/gm)) statics.add(m[1]!);
      for (const m of src.matchAll(/import\s+\*\s+as\s+(\w+)/gm)) statics.add(m[1]!);
      // Dynamic destructuring: const { a, b: c } = await import / require(
      for (const m of src.matchAll(/(?:const|let|var)\s+\{([^}]*)\}\s*=\s*await\s+import/gm)) {
        for (const n of (m[1] || "").split(",")) {
          const local = n.trim().split(/\s*:\s*/).pop()!.trim();
          if (local && statics.has(local)) offenders.push(`${path.relative(SRC, file)}: '${local}'`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });
});
