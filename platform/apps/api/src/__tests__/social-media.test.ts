// Social upload validation: mime allowlist, 8MB cap, 4-file cap.
import { describe, it, expect } from "vitest";
import {
  AVATAR_MAX_BYTES,
  MAX_FILES,
  MAX_FILE_BYTES,
  normalizeMediaInput,
  validateAvatarFile,
  validateSocialFile,
} from "../services/social-media.service.js";

describe("avatar upload validation", () => {
  it("accepts common raster formats under the cap", () => {
    for (const mime of ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"]) {
      expect(validateAvatarFile(mime, 1024)).toBeNull();
    }
  });

  it("rejects SVG and non-images", () => {
    expect(validateAvatarFile("image/svg+xml", 1024)).not.toBeNull();
    expect(validateAvatarFile("video/mp4", 1024)).not.toBeNull();
  });

  it("enforces the 4MB cap", () => {
    expect(validateAvatarFile("image/jpeg", AVATAR_MAX_BYTES)).toBeNull();
    expect(validateAvatarFile("image/jpeg", AVATAR_MAX_BYTES + 1)).toMatch(/4MB/);
    expect(validateAvatarFile("image/jpeg", 0)).not.toBeNull();
  });
});

describe("social upload validation", () => {
  it("accepts common raster formats under the cap", () => {
    for (const mime of ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"]) {
      expect(validateSocialFile(mime, 1024, 1)).toBeNull();
    }
  });

  it("rejects SVG (script-carrying) and non-images", () => {
    expect(validateSocialFile("image/svg+xml", 1024, 1)).not.toBeNull();
    expect(validateSocialFile("video/mp4", 1024, 1)).not.toBeNull();
    expect(validateSocialFile("application/pdf", 1024, 1)).not.toBeNull();
  });

  it("enforces the 8MB per-file cap", () => {
    expect(validateSocialFile("image/jpeg", MAX_FILE_BYTES, 1)).toBeNull();
    expect(validateSocialFile("image/jpeg", MAX_FILE_BYTES + 1, 1)).toMatch(/8MB/);
    expect(validateSocialFile("image/jpeg", 0, 1)).not.toBeNull();
  });

  it("enforces the per-post file count", () => {
    expect(validateSocialFile("image/jpeg", 1024, MAX_FILES)).toBeNull();
    expect(validateSocialFile("image/jpeg", 1024, MAX_FILES + 1)).toMatch(/Max 4/);
  });
});

describe("attach input normalization", () => {
  const ID = "123e4567-e89b-12d3-a456-426614174000";
  const ID2 = "123e4567-e89b-12d3-a456-426614174001";

  it("accepts legacy string ids as non-spoiler", () => {
    expect(normalizeMediaInput([ID])).toEqual([{ id: ID, spoiler: false }]);
  });

  it("accepts {id, spoiler} objects and drops malformed entries", () => {
    expect(
      normalizeMediaInput([
        { id: ID, spoiler: true },
        { id: ID2 },
        "not-a-uuid",
        { id: "short" },
        null,
      ]),
    ).toEqual([
      { id: ID, spoiler: true },
      { id: ID2, spoiler: false },
    ]);
  });

  it("dedupes and caps at MAX_FILES", () => {
    const many = Array.from({ length: 10 }, (_, i) => ({
      id: `123e4567-e89b-12d3-a456-42661417${String(i).padStart(4, "0")}`,
    }));
    const out = normalizeMediaInput([ID, ...many, ID]);
    expect(out.length).toBeLessThanOrEqual(MAX_FILES);
    expect(new Set(out.map((o) => o.id)).size).toBe(out.length);
  });
});
