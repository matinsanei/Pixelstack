// CMS default-template validation: unknown blockTypes, tenant injection,
// size caps and empty templates are rejected BEFORE reaching the DB — a
// bad save can never ship a broken homepage to every new shop.
import { describe, it, expect } from "vitest";
import {
  KNOWN_BLOCK_TYPES,
  validateTemplateBlocks,
} from "../services/cms-template.service.js";

describe("validateTemplateBlocks", () => {
  it("accepts a well-formed template", () => {
    const blocks = [
      { blockType: "heroCarousel", heroslider: [] },
      { blockType: "featuredProducts", title: "Featured" },
    ];
    expect(validateTemplateBlocks(blocks)).toEqual(blocks);
  });

  it("rejects non-arrays and empty arrays", () => {
    expect(() => validateTemplateBlocks({})).toThrow("JSON array");
    expect(() => validateTemplateBlocks([])).toThrow("at least one block");
  });

  it("rejects unknown blockTypes with the known list", () => {
    expect(() => validateTemplateBlocks([{ blockType: "nope" }])).toThrow(
      "unknown blockType",
    );
  });

  it("rejects tenant pinning (templates are shop-agnostic)", () => {
    expect(() =>
      validateTemplateBlocks([{ blockType: "card", tenant: "shopx" }]),
    ).toThrow("'tenant' is forbidden");
  });

  it("rejects oversized templates", () => {
    const many = Array.from({ length: 51 }, (_, i) => ({
      blockType: "card",
      i,
    }));
    expect(() => validateTemplateBlocks(many)).toThrow("exceeds 50 blocks");
  });

  it("covers every mapper block slug", () => {
    // The validator and the storefront mapper must agree on block names.
    for (const slug of [
      "heroCarousel",
      "featuredProducts",
      "promotionalBanner",
      "artemisBlock",
      "searchbar",
    ]) {
      expect(KNOWN_BLOCK_TYPES.has(slug)).toBe(true);
    }
  });
});
