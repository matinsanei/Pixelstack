// drizzle folder integrity: journal ↔ SQL files ↔ snapshots must agree.
// The boot migrator keys everything off this chain (content hashes in idx
// order); a broken link here is a broken deploy.
import { describe, it, expect } from "vitest";
import { readFileSync, existsSync, readdirSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const here = dirname(fileURLToPath(import.meta.url));
const drizzleDir = resolve(here, "../../drizzle");
const metaDir = resolve(drizzleDir, "meta");

function journal() {
  return JSON.parse(readFileSync(resolve(metaDir, "_journal.json"), "utf8"));
}

describe("journal continuity", () => {
  it("idx values are contiguous from 0", () => {
    const idxs = journal().entries.map((e: { idx: number }) => e.idx).sort((a: number, b: number) => a - b);
    idxs.forEach((idx: number, i: number) => expect(idx).toBe(i));
  });

  it("every entry has a matching .sql file", () => {
    for (const e of journal().entries) {
      expect(existsSync(resolve(drizzleDir, `${e.tag}.sql`)), e.tag).toBe(true);
    }
  });
});

describe("snapshot chain", () => {
  it("one snapshot per journal entry, zero-padded names", () => {
    const entries = journal().entries;
    for (const e of entries) {
      const name = `${String(e.idx).padStart(4, "0")}_snapshot.json`;
      expect(existsSync(resolve(metaDir, name)), name).toBe(true);
    }
    const snaps = readdirSync(metaDir).filter((f) => /^\d{4}_snapshot\.json$/.test(f));
    expect(snaps).toHaveLength(entries.length);
  });

  it("prevId links form one unbroken chain with unique ids", () => {
    const entries = journal().entries;
    const ids = new Set<string>();
    let prev: string | null = null;
    for (const e of entries) {
      const name = `${String(e.idx).padStart(4, "0")}_snapshot.json`;
      const snap = JSON.parse(readFileSync(resolve(metaDir, name), "utf8"));
      expect(ids.has(snap.id), `duplicate snapshot id in ${name}`).toBe(false);
      ids.add(snap.id);
      if (prev !== null) {
        expect(snap.prevId, `${name} prevId`).toBe(prev);
      }
      prev = snap.id;
    }
  });
});
