// Social-rust type contract guard (offline, no DB).
//
// social-rust decodes timestamp columns as chrono::DateTime<Utc>, i.e. it
// requires TIMESTAMPTZ. A plain `timestamp` column panics the Rust worker
// (sqlx ColumnDecode) and every feed/discovery read surfaces as gRPC
// CANCELLED → HTTP 500. That is exactly what took the feed down (0037
// `platform_profiles.created_at`); this test fails the build if any table
// social-rust reads ever drifts back to `timestamp without time zone`.
import { describe, expect, it } from "vitest";
import { getTableColumns } from "drizzle-orm";
import { PgTimestamp } from "drizzle-orm/pg-core";
import {
  platformProfiles,
  socialChannelMembers,
  socialChannels,
  socialCommentVotes,
  socialComments,
  socialFollows,
  socialGroupMembers,
  socialGroups,
  socialMessages,
  socialPosts,
  socialVotes,
} from "../db/schema.js";

const RUST_READ_TABLES = {
  platformProfiles,
  socialPosts,
  socialComments,
  socialCommentVotes,
  socialVotes,
  socialFollows,
  socialGroups,
  socialGroupMembers,
  socialChannels,
  socialChannelMembers,
  socialMessages,
} as const;

describe("social-rust timestamp contract", () => {
  for (const [tableName, table] of Object.entries(RUST_READ_TABLES)) {
    it(`${tableName}: every timestamp column is TIMESTAMPTZ`, () => {
      const columns = getTableColumns(table);
      const stamps = Object.entries(columns).filter((entry): entry is [string, PgTimestamp<any>] =>
        entry[1] instanceof PgTimestamp,
      );
      expect(
        stamps.length,
        `${tableName} has no timestamp columns at all?`,
      ).toBeGreaterThan(0);
      for (const [colName, col] of stamps) {
        expect(
          col.withTimezone,
          `${tableName}.${colName} must be timestamp with time zone (social-rust decodes DateTime<Utc>)`,
        ).toBe(true);
      }
    });
  }
});
