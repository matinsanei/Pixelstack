// migrate-plan: the pure contract behind the convergent boot migrator.
// DDL absorbs "already exists"; DML stays strict; `when` never gates.
import { describe, it, expect } from "vitest";
import {
  splitStatements,
  classifyStatement,
  isToleratedError,
  hashFileContent,
  folderFingerprint,
} from "../db/migrate-plan.js";

describe("splitStatements", () => {
  it("splits on drizzle breakpoints and drops empties", () => {
    const sql = `CREATE TABLE "a" ("id" uuid);
--> statement-breakpoint
ALTER TABLE "a" ADD COLUMN "b" text;--> statement-breakpoint
`;
    expect(splitStatements(sql)).toHaveLength(2);
  });

  it("keeps files without breakpoints whole", () => {
    expect(splitStatements("CREATE EXTENSION IF NOT EXISTS pgcrypto;")).toHaveLength(1);
  });
});

describe("classifyStatement", () => {
  it.each([
    ['CREATE TABLE "x" ("id" uuid);', "DDL"],
    ["  ALTER TABLE x ADD COLUMN y text;", "DDL"],
    ["CREATE UNIQUE INDEX i ON t (a);", "DDL"],
    ["CREATE INDEX IF NOT EXISTS i ON t (a);", "DDL"],
    ["COMMENT ON TABLE x IS 'hi';", "DDL"],
    ["DROP TABLE x;", "DROP"],
    ["drop index if exists i;", "DROP"],
    ["INSERT INTO t (a) VALUES (1);", "DML"],
    ["insert into t select * from u;", "DML"],
    ["UPDATE t SET a = 1;", "DML"],
    ["DELETE FROM t;", "DML"],
    ["WITH m AS (SELECT 1) UPDATE t SET a = 1;", "DML"],
    ["SELECT 1;", "DDL"],
  ])("%s → %s", (stmt, kind) => {
    expect(classifyStatement(stmt)).toBe(kind);
  });

  it("skips leading -- comments to find the verb", () => {
    expect(classifyStatement("-- 0037: header\n-- more\nALTER TABLE x ADD COLUMN y text;")).toBe("DDL");
  });
});

describe("isToleratedError", () => {
  it("absorbs already-exists codes on DDL", () => {
    for (const code of ["42P07", "42701", "42710", "42723", "42P06"]) {
      expect(isToleratedError(code, "DDL")).toBe(true);
    }
  });

  it("absorbs undefined_table on DROP (already dropped = converged)", () => {
    expect(isToleratedError("42P01", "DROP")).toBe(true);
    expect(isToleratedError("42P01", "DDL")).toBe(false);
  });

  it("absorbs unique_violation on INSERT only (seed already there)", () => {
    expect(isToleratedError("23505", "DML")).toBe(true);
  });

  it("stays loud on everything else", () => {
    expect(isToleratedError("23505", "DDL")).toBe(false);
    expect(isToleratedError("42P01", "DML")).toBe(false);
    expect(isToleratedError("42601", "DDL")).toBe(false); // syntax error
    expect(isToleratedError(undefined, "DDL")).toBe(false);
    expect(isToleratedError("28P01", "DDL")).toBe(false); // auth — never absorb
  });
});

describe("hashing + fingerprint", () => {
  it("hashFileContent is stable and content-sensitive", () => {
    const a = hashFileContent("SELECT 1;");
    expect(a).toBe(hashFileContent("SELECT 1;"));
    expect(a).not.toBe(hashFileContent("SELECT 2;"));
  });

  it("folderFingerprint ignores entry order but notices any change", () => {
    const base = [
      { idx: 0, tag: "a", hash: "h1" },
      { idx: 1, tag: "b", hash: "h2" },
    ];
    const reordered = [base[1]!, base[0]!];
    expect(folderFingerprint(reordered)).toBe(folderFingerprint(base));
    expect(folderFingerprint([{ idx: 0, tag: "a", hash: "CHANGED" }, base[1]!])).not.toBe(
      folderFingerprint(base),
    );
  });
});
