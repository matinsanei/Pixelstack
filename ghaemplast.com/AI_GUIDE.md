# ghaemplast.com — AI Product Import Guide

> **For AI Agents** — How to add products to Saleor (PixelStack Enterprise). All operations run against **server** `https://api-saleor.ghaemplast.com` — never localhost.

## 1. Stack & Endpoints

| Service | Public URL | Internal (Docker) |
|---------|------------|-------------------|
| Saleor GraphQL | `https://api-saleor.ghaemplast.com/graphql/` | `http://saleor-api:8000/graphql/` |
| Custom API (BFF) | `https://api.ghaemplast.com` | `http://custom-api:3000` |
| Web Frontend | `https://ghaemplast.com` | `http://web-frontend:3001` |

- Saleor version: `3.23.20` (pinned)
- Currency: `IRR` (amounts are **Rial**. JSON source is `TOMAN` → `amount_irr = amount_toman * 10`)
- Channel: `default-channel` / `Q2hhbm5lbDoy`
- Warehouse: `default-warehouse` / `V2FyZWhvdXNlOmYzYjkzYTE5LWQ4M2MtNDNlNi1hNDkxLWVhNjAyYmM3NTUyZA==`
- App Token (example, rotate in production): `Bearer lsAfHFL2MBfzfhV8jISKNHaWaDYvJl` → App `customapi` (`QXBwOjE=`)
- Auth header: `Authorization: Bearer <TOKEN>`

## 2. Canonical IDs

```json
{
  "channelId": "Q2hhbm5lbDoy",
  "warehouse": "V2FyZWhvdXNlOmYzYjkzYTE5LWQ4M2MtNDNlNi1hNDkxLWVhNjAyYmM3NTUyZA==",
  "productType": {
    "id": "UHJvZHVjdFR5cGU6Ng==",
    "name": "ظروف یکبارمصرف و بسته‌بندی غذایی",
    "slug": "zrwf-ykhbrmsrf-w-bsthbndy-gdhyy"
  },
  "category": {
    "id": "Q2F0ZWdvcnk6MTY=",
    "name": "پویش پلاستیک",
    "slug": "pwysh-plstykh"
  },
  "otherProductType": {
    "id": "UHJvZHVjdFR5cGU6NA==",
    "name": "لیوان کاغذی",
    "slug": "lywn-khgdhy"
  }
}
```

All 29 seed products use `UHJvZHVjdFR5cGU6Ng==` + `Q2F0ZWdvcnk6MTY=`.

## 3. ProductType Attributes (post-migration)

**After migration 2026-08-30** — `packaging-type` moved from product → variant, `capacity-ml` removed from variant.

```json
{
  "productAttributes (9)": [
    "brand (QXR0cmlidXRlOjE5) DROPDOWN - پولاد پویش",
    "Shape (QXR0cmlidXRlOjIw) DROPDOWN - گرد/مربع/مستطیل",
    "Capacity (QXR0cmlidXRlOjIx) NUMERIC - 100..2200",
    "Compartments (QXR0cmlidXRlOjIy) DROPDOWN - 1/2/3/4",
    "pack-count (QXR0cmlidXRlOjIz) DROPDOWN - 0",
    "manufacturer-model (QXR0cmlidXRlOjI0) PLAIN_TEXT",
    "dimensions (QXR0cmlidXRlOjI1) PLAIN_TEXT",
    "freezer-safe (QXR0cmlidXRlOjI3) BOOLEAN",
    "microwave-safe (QXR0cmlidXRlOjI4) BOOLEAN"
  ],
  "variantAttributes (2)": [
    "color (QXR0cmlidXRlOjE=) SWATCH - شفاف/مشکی/کرافت/قرمز (auto-created)",
    "packaging-type (QXR0cmlidXRlOjI2) DROPDOWN - بسته ای/کارتن/نامشخص (auto-created)"
  ]
}
```

**Rules:**
- `Capacity` product-level holds the ml (numeric string). Variant `capacity-ml` (`QXR0cmlidXRlOjI5`) is **deprecated — do not send**.
- Variant must have `color` + `packaging-type`. Use `values: ["شفاف"]` for SWATCH (not `swatch` object) and `values: ["بسته ای"]` for DROPDOWN — Saleor auto-creates missing values.
- For BOOLEAN use `boolean: true/false`, for NUMERIC use `numeric: "1750"`, for DROPDOWN/SWATCH use `values: ["X"]`.
- Empty attributes → skip, do not send empty string.

## 4. Product & Variant Model

**Every product has 2 variants:**
- **بسته 50 عددی** — `quantity: 50` in `default-warehouse`, price = `amount_irr` (e.g. `460000`)
- **کارتن 40 بسته‌ای** — `quantity: 20` cartons, price = `amount_irr * 40` (e.g. `18400000`)

**SKU convention:**
- Pack: `pp<Cap>clr` (e.g. `pp1750clr`) or `pp1750bk` for black
- Carton: `<packSku>-CARTON`
- On collision append `-2`, `-3` (e.g. `pp250clr-2`)

**Slug convention:**
- `poolad-poyesh-<cap>` (e.g. `poolad-poyesh-1750`)
- Duplicates → append `-2`, `-3`
- Special: 2خانه → `poolad-poyesh-2khane`, 3خانه → `poolad-poyesh-3khane`

**Description:** Must be `JSONString` with EditorJS blocks:
```json
"{\"blocks\": [{\"type\": \"paragraph\", \"data\": {\"text\": \"...\"}}]}"
```

**ChannelListing:** Always `{"channelId": "Q2hhbm5lbDoy", "isPublished": true, "visibleInListings": true}`

## 5. GraphQL Mutations

### 5.1 Bulk Create (preferred, batch 50)

```graphql
mutation ProductBulkCreate($products: [ProductBulkCreateInput!]!) {
  productBulkCreate(products: $products, errorPolicy: REJECT_FAILED_ROWS) {
    count
    results {
      product { id name slug variants { id sku } }
      errors { path message code attributes values }
    }
  }
}
```

**Variables example (one product with 2 variants):**
```json
{
  "products": [{
    "name": "ظرف گرد پولاد پویش 500 سی‌سی",
    "slug": "poolad-poyesh-500",
    "productType": "UHJvZHVjdFR5cGU6Ng==",
    "category": "Q2F0ZWdvcnk6MTY=",
    "description": "{\"blocks\": [{\"type\": \"paragraph\", \"data\": {\"text\": \"...\"}}]}",
    "attributes": [
      {"id": "QXR0cmlidXRlOjE5", "values": ["پولاد پویش"]},
      {"id": "QXR0cmlidXRlOjIw", "values": ["گرد"]},
      {"id": "QXR0cmlidXRlOjIx", "numeric": "500"},
      {"id": "QXR0cmlidXRlOjIy", "values": ["1"]},
      {"id": "QXR0cmlidXRlOjI3", "boolean": true},
      {"id": "QXR0cmlidXRlOjI4", "boolean": true}
    ],
    "channelListings": [{"channelId": "Q2hhbm5lbDoy", "isPublished": true, "visibleInListings": true}],
    "variants": [
      {
        "sku": "pp500clr",
        "name": "بسته 50 عددی شفاف",
        "attributes": [
          {"id": "QXR0cmlidXRlOjE=", "values": ["شفاف"]},
          {"id": "QXR0cmlidXRlOjI2", "values": ["بسته ای"]}
        ],
        "stocks": [{"warehouse": "V2FyZWhvdXNlOmYzYjkzYTE5LWQ4M2MtNDNlNi1hNDkxLWVhNjAyYmM3NTUyZA==", "quantity": 50}],
        "channelListings": [{"channelId": "Q2hhbm5lbDoy", "price": "200000"}],
        "trackInventory": true
      },
      {
        "sku": "pp500clr-CARTON",
        "name": "کارتن 40 بسته‌ای",
        "attributes": [
          {"id": "QXR0cmlidXRlOjE=", "values": ["شفاف"]},
          {"id": "QXR0cmlidXRlOjI2", "values": ["کارتن"]}
        ],
        "stocks": [{"warehouse": "V2FyZWhvdXNlOmYzYjkzYTE5LWQ4M2MtNDNlNi1hNDkxLWVhNjAyYmM3NTUyZA==", "quantity": 20}],
        "channelListings": [{"channelId": "Q2hhbm5lbDoy", "price": "8000000"}],
        "trackInventory": true
      }
    ]
  }]
}
```

**Notes:**
- Do not use `field` in errors — correct field is `path`.
- `cost` limit is 50000 per request — batch 50 is safe.
- Retry with exponential backoff on `SSLEOF`/timeout; Saleor has 10s `AbortController` timeout on BFF.

### 5.2 Add Carton Variant to Existing Product

```graphql
mutation VariantBulk($product: ID!, $variants: [ProductVariantBulkCreateInput!]!) {
  productVariantBulkCreate(product: $product, variants: $variants, errorPolicy: REJECT_FAILED_ROWS) {
    count
    results { productVariant { id sku } errors { path message } }
  }
}
```

### 5.3 Update Variant Attributes (fix packaging)

```graphql
mutation UpdateVariant($id: ID!, $input: ProductVariantInput!) {
  productVariantUpdate(id: $id, input: $input) {
    productVariant { id sku attributes { attribute { slug } values { name } } }
    errors { field message }
  }
}
# input: { attributes: [{id: "QXR0cmlidXRlOjE=", values: ["شفاف"]}, {id: "QXR0cmlidXRlOjI2", values: ["بسته ای"]}] }
```

### 5.4 Update ProductType (move attribute)

```graphql
mutation UpdatePT($id: ID!, $input: ProductTypeInput!) {
  productTypeUpdate(id: $id, input: $input) {
    productType { id productAttributes { slug } variantAttributes { slug } }
    errors { field message }
  }
}
# To move packaging-type to variant: productAttributes without QXR0cmlidXRlOjI2, variantAttributes with it
```

## 6. Source File

**Location:** `ghaemplast.com/poolad_poyesh_saleor_products.json` (also at root for backward compat)

**Schema:**
```json
{
  "schema_version": "1.0.0",
  "products": [
    {
      "name": "string",
      "slug": "string (may duplicate - deduplicate by cap)",
      "description": "string (rich text)",
      "price": {"amount": 46000, "currency": "TOMAN", "amount_irr": 460000},
      "specifications": {"capacity_ml": 1750, "shape": "گرد", "compartments": 1, "freezer_safe": true},
      "attributes": [{"attribute": "brand", "value": "پولاد پویش", "variant": false}],
      "variants": [{"sku": "pp1750clr", "attributes": {"capacity_ml": 1750, "color": "شفاف"}}]
    }
  ]
}
```

**Important:** Slugs in source duplicate (`poolad-poyesh` x3) — AI must deduplicate as `poolad-poyesh-<cap>` and SKUs as `pp<Cap>clr` with `-2` suffix on collision. Variant `capacity_ml` is **redundant** — ignore at variant level.

## 7. Verification

```graphql
# Check 29 products in category
query {
  products(first: 30, filter: {categories: ["Q2F0ZWdvcnk6MTY="]}, channel: "default-channel") {
    totalCount
  }
}

# Fetch product with variants
query Get($id: ID!) {
  product(id: "UHJvZHVjdDoyMA==") {
    name slug
    attributes { attribute { slug } values { name } }
    variants { sku name attributes { attribute { slug } values { name } } stocks { quantity } channelListings { price { amount } } }
  }
}
```

Frontend: `https://ghaemplast.com/products/<slug>` — ISR cache 5min, Varnish 5min. After bulk, purge via `POST /api/revalidate` with `REVALIDATE_SECRET`.

## 8. Gotchas

- PgBouncer in `transaction` mode — all `FOR UPDATE` must be inside `db.transaction()`
- Materialized views `product_details_view` — Saleor webhook triggers `REFRESH`, but manual `REFRESH MATERIALIZED VIEW` may be needed after bulk
- `product.slug` may be undefined in webhook payload — do not rely
- Saleor dashboard runs on `http://localhost:9000` inside container, not public
- Never use `docker volume prune -f`
- Admin panel text must be English (per `CLAUDE.md`)

## 9. Checklist for AI Before Import

- [ ] Verify `SALEOR_ADMIN_AUTH_TOKEN` valid (`app { id }` query)
- [ ] Confirm `productType` / `category` / `channel` / `warehouse` IDs
- [ ] Deduplicate slugs/SKUs
- [ ] Map attributes to correct IDs and input types (`numeric`/`values`/`boolean`)
- [ ] Double-variant per product (بسته / کارتن) with prices `irr` and `irr*40`
- [ ] Batch 50 with `REJECT_FAILED_ROWS`
- [ ] Verify via `products { totalCount }` after import
- [ ] Log errors per `results[].errors`

---
*Generated 2026-08-30 for ghaemplast.com import — 29 products / 58 variants seeded. See `poolad_poyesh_saleor_products.json` for source.*
