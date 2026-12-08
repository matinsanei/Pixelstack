// src/db/migrate-plan.ts — PURE migration-planning helpers (no DB, unit-tested).
//
// Contract of the boot migrator (see migrate.ts):
//   1. Every boot converges the schema from scratch: each journal entry's SQL
//      runs unless its exact content-hash is already journaled.
//   2. DDL is TOLERANT: "already exists" errors mean "already converged" and
//      are absorbed (this is what makes from-scratch boots safe on old DBs
//      and on files edited after applying).
//   3. DML is STRICT (except INSERT-vs-existing-row): data must apply exactly
//      once; anything else fails LOUD. Seed INSERTs in this repo are written
//      idempotent (ON CONFLICT / WHERE NOT EXISTS) by convention.
//   4. `when` timestamps in _journal.json are INFORMATIONAL ONLY. Nothing in
//      the boot path compares them (the future-`when` high-water poison of
//      Oct 2026 proved wall-clock ordering can never gate schema truth).
//   5. Steady-state boots short-circuit via a content fingerprint (O(1)).

import { createHash } from "crypto";

export const STATEMENT_BREAKPOINT = "--> statement-breakpoint";

/** Split a migration file into executable statements. */
export function splitStatements(sqlText: string): string[] {
  return sqlText
    .split(STATEMENT_BREAKPOINT)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

export type StatementKind = "DDL" | "DROP" | "DML" | "OTHER";

/**
 * First meaningful word of a statement (leading -- comments skipped).
 * WITH ... is classified DML (strict): a data CTE must apply exactly once;
 * a bare WITH..SELECT that errors is a real problem, not convergence.
 */
export function classifyStatement(statement: string): StatementKind {
  const lines = statement.split("\n");
  let first = "";
  for (const line of lines) {
    const t = line.trim();
    if (!t || t.startsWith("--")) continue;
    first = t;
    break;
  }
  const word = (first.split(/\s+/)[0] || "").toUpperCase().replace(/[^A-Z]/g, "");
  if (word === "INSERT" || word === "UPDATE" || word === "DELETE" || word === "MERGE" || word === "WITH") {
    return "DML";
  }
  if (word === "DROP") return "DROP";
  return "DDL";
}

/**
 * SQLSTATEs that mean "already converged" (Postgres ≥ 12):
 *   42P07 duplicate_table (CREATE TABLE / INDEX with a taken name)
 *   42701 duplicate_column (ADD COLUMN twice)
 *   42710 duplicate_object (constraint / policy / trigger / extension)
 *   42723 duplicate_function
 *   42P06 duplicate_schema
 *   42P01 undefined_table — DROP-only: dropping what's already gone is done.
 *   23505 unique_violation — INSERT-only: the seed row is already there.
 */
const TOLERATED_DDL = new Set(["42P07", "42701", "42710", "42723", "42P06"]);

/** True when this error code is convergence noise for this statement kind. */
export function isToleratedError(code: string | undefined, kind: StatementKind): boolean {
  if (!code) return false;
  if (kind === "DML") return code === "23505";
  if (kind === "DROP") return TOLERATED_DDL.has(code) || code === "42P01";
  return TOLERATED_DDL.has(code);
}

/** Content hash of one migration file (hex sha256 of raw bytes). */
export function hashFileContent(raw: Buffer | string): string {
  return createHash("sha256").update(raw).digest("hex");
}

/** Whole-folder fingerprint: changes iff any entry's content changes. */
export function folderFingerprint(pairs: Array<{ idx: number; tag: string; hash: string }>): string {
  const canon = [...pairs]
    .sort((a, b) => a.idx - b.idx)
    .map((p) => `${p.idx}:${p.tag}:${p.hash}`)
    .join("\n");
  return createHash("sha256").update(canon, "utf8").digest("hex");
}
