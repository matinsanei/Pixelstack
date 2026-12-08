import { NextResponse } from 'next/server';

const AI_CATALOG = {
  specVersion: "1.0",
  host: {
    displayName: "PixelStack Enterprise",
    identifier: "did:web:pixelstack.cloud",
    documentationUrl: "https://pixelstack.cloud/llms.txt",
    logoUrl: "https://pixelstack.cloud/images/logo.png"
  },
  entries: [
    {
      identifier: "urn:air:pixelstack.cloud:content:llms",
      displayName: "PixelStack LLM Directory",
      type: "text/markdown",
      url: "https://pixelstack.cloud/llms.txt",
      description: "Comprehensive index and documentation for autonomous AI agents.",
      representativeQueries: [
        "Search PixelStack enterprise products",
        "Browse technology categories",
        "Find digital device deals"
      ],
      tags: ["ecommerce", "catalog", "products", "electronics"],
      updatedAt: "2026-11-22T00:00:00Z"
    },
    {
      identifier: "urn:air:pixelstack.cloud:api:products",
      displayName: "PixelStack Products API",
      type: "application/json",
      url: "https://pixelstack.cloud/api/recommendations/suggestions",
      description: "Product search and catalog recommendation endpoint.",
      representativeQueries: [
        "Product search API",
        "Catalog items"
      ],
      tags: ["api", "products", "search"],
      updatedAt: "2026-11-22T00:00:00Z"
    }
  ]
};

export function GET() {
  return NextResponse.json(AI_CATALOG, {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=86400, stale-while-revalidate=3600',
    },
  });
}
