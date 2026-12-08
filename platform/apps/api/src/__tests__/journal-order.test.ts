// Journal high-water guard (the Oct-2026 outage): Drizzle's migrator only
// applies entries with `when` > MAX(created_at). Hand-set FUTURE whens
// (idx 32-38 were dated Oct 18-21 while 39+ used real Oct 11-14 dates)
// poisoned the high-water mark and silently skipped idx 39-54 on every
// boot — half-migrated API, hours of blind debugging.
//
// Rules locked here:
//  1. idx sequence has no gaps (0..max, continuous).
//  2. From the repair point (idx 39) onward, `when` is non-decreasing.
//  3. New entries (idx > 54, i.e. added after the repair) must continue the
//     chain AND must not be future-dated (tolerance: 1h clock skew).
// idx <= 54 history (incl. the 32-38 poison) is grandfathered — the server
// journal was surgically repaired, and migrate.ts now fails LOUD on any
// future skip instead of booting half-migrated.
import { describe, it, expect } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const journal = JSON.parse(
  readFileSync(resolve(__dirname, "../../drizzle/meta/_journal.json"), "utf8"),
);

const REPAIR_IDX = 39;
const BASELINE_MAX_IDX = 54;
const FUTURE_TOLERANCE_MS = 3600_000;

describe("drizzle journal order", () => {
  it("has a continuous idx sequence starting at 0", () => {
    const idxs = journal.entries.map((e: any) => e.idx);
    expect(idxs).toEqual(Array.from({ length: idxs.length }, (_, i) => i));
  });

  it("is non-decreasing in `when` from the repair point on", () => {
    const tail = journal.entries.filter((e: any) => e.idx >= REPAIR_IDX);
    for (let i = 1; i < tail.length; i++) {
      expect(
        tail[i].when,
        `journal when inversion at idx ${tail[i].idx} (${tail[i].tag}) after idx ${tail[i - 1].idx}`,
      ).toBeGreaterThanOrEqual(tail[i - 1].when);
    }
  });

  it("never future-dates new entries", () => {
    const now = Date.now();
    for (const e of journal.entries) {
      if (e.idx <= BASELINE_MAX_IDX) continue;
      expect(
        e.when,
        `journal idx ${e.idx} (${e.tag}) is future-dated — hand-set whens poison the migrator high-water mark`,
      ).toBeLessThanOrEqual(now + FUTURE_TOLERANCE_MS);
    }
  });

  it("every journal entry has its .sql file on disk", () => {
    for (const e of journal.entries) {
      expect(
        existsSync(resolve(__dirname, `../../drizzle/${e.tag}.sql`)),
        `missing file for journal idx ${e.idx} (${e.tag})`,
      ).toBe(true);
    }
  });
});
