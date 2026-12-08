import { describe, expect, it } from "vitest";
import {
  isConnectionError,
  parseReplicaHosts,
  readDb,
} from "../config/drizzle.js";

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

describe("isConnectionError", () => {
  it("detects PgBouncer cached-DNS connection failures", () => {
    expect(
      isConnectionError(
        new Error(
          "server login has been failing, cached error: server DNS lookup failed (server_login_retry)",
        ),
      ),
    ).toBe(true);
  });

  it("detects refused / unreachable connections", () => {
    expect(isConnectionError(new Error("connect ECONNREFUSED 172.18.0.26:5432"))).toBe(
      true,
    );
    expect(isConnectionError(new Error("getaddrinfo ENOTFOUND postgres-replica-2"))).toBe(
      true,
    );
  });

  it("detects connection timeouts and terminations", () => {
    expect(isConnectionError(new Error("Connection terminated unexpectedly"))).toBe(
      true,
    );
    expect(isConnectionError(new Error("connect ETIMEDOUT 172.18.0.26:5432"))).toBe(
      true,
    );
  });

  it("does NOT classify business/query errors as connection errors", () => {
    expect(isConnectionError(new Error("relation \"orders\" does not exist"))).toBe(
      false,
    );
    expect(isConnectionError(new Error("duplicate key value violates unique constraint"))).toBe(
      false,
    );
    expect(isConnectionError(undefined)).toBe(false);
    expect(isConnectionError("ECONNREFUSED")).toBe(false);
  });
});

describe("readDb write guard (F7)", () => {
  it("blocks insert on readDb with a clear error", () => {
    expect(() => (readDb as unknown as Record<string, unknown>).insert).toThrow(
      /Write operation "insert" is not allowed on the read replica/,
    );
  });

  it("blocks update and delete on readDb", () => {
    expect(() => (readDb as unknown as Record<string, unknown>).update).toThrow(
      /not allowed on the read replica/,
    );
    expect(() => (readDb as unknown as Record<string, unknown>).delete).toThrow(
      /not allowed on the read replica/,
    );
  });
});

