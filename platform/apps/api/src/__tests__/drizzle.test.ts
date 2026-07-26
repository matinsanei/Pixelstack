import { describe, expect, it } from "vitest";
import { parseReplicaHosts } from "../config/drizzle.js";

describe("parseReplicaHosts", () => {
  it("parses a comma-separated list of replica hosts", () => {
    expect(
      parseReplicaHosts(
        "postgres-replica-1, postgres-replica-2 ,postgres-replica-3",
      ),
    ).toEqual([
      "postgres-replica-1",
      "postgres-replica-2",
      "postgres-replica-3",
    ]);
  });

  it("returns an empty array when no replica hosts are configured", () => {
    expect(parseReplicaHosts("")).toEqual([]);
    expect(parseReplicaHosts(undefined)).toEqual([]);
  });
});
