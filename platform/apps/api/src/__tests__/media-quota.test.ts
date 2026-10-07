// Media quota math (pure). DB accounting paths are server-tested.
import { describe, it, expect } from "vitest";
import { formatBytes, quotaExceeded } from "../services/media-store.service.js";

const GIB = 1024 * 1024 * 1024;

describe("quotaExceeded", () => {
  it("allows under quota, blocks overflow", () => {
    expect(quotaExceeded(9 * GIB, 1 * GIB, 10 * GIB)).toBe(false);
    expect(quotaExceeded(9 * GIB, 1 * GIB + 1, 10 * GIB)).toBe(true);
    expect(quotaExceeded(10 * GIB, 1, 10 * GIB)).toBe(true);
    expect(quotaExceeded(0, 0, 10 * GIB)).toBe(false);
  });
});

describe("formatBytes", () => {
  it("formats human sizes", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(1536)).toBe("1.5 KB");
    expect(formatBytes(5 * 1024 * 1024)).toBe("5.0 MB");
    expect(formatBytes(10 * GIB)).toBe("10.0 GB");
  });
});
