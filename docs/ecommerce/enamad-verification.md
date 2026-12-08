# Enamad Verification Guide - PixelStack Enterprise

> Domain: `ghaemplast.com`  
> Latest Verified Token: `48285212` (August/September 2025)  
> Previous Token: `56649727`  
> Implementation Location: `platform/apps/web`

---

## 1. Overview and Verification Methods

Enamad (enamad.ir) provides three parallel verification methods for domain ownership verification. In PixelStack Enterprise, all three methods are supported concurrently to ensure instant verification regardless of crawler behavior:

| Method | Enamad Requirement | Implementation Location |
|--------|---------------------|-------------------------|
| **File** | Empty `TOKEN.txt` at website root: `https://ghaemplast.com/TOKEN.txt` | `platform/apps/web/public/TOKEN.txt` |
| **Meta Tag** | `<meta name="enamad" content="TOKEN" />` in `<head>` of homepage `https://ghaemplast.com/` | `src/app/[locale]/layout.tsx` via `generateMetadata().other.enamad` |
| **Page Title** | String `TOKEN` present in `<title>` of homepage (temporary) | `src/app/[locale]/layout.tsx` via `generateMetadata().title` |

> **Important Note:** The Enamad crawler reads `http://ghaemplast.com/` **without following redirects**. By default, our site redirects `/` to `/fa` with an HTTP 307 redirect (`next-intl`). If the crawler does not follow redirects, it never evaluates the `<head>`. Therefore, a temporary internal rewrite is used during verification.

---

## 2. Implementation Details

### 2.1 Verification File (`TOKEN.txt`)

```bash
# Create the empty token file in public assets
touch platform/apps/web/public/48285212.txt
```

**Routing Behavior:**

In `src/proxy.ts`, the `config.matcher` excludes `[^/]+\.txt` from i18n middleware handling:

```ts
export const config = {
  matcher: ['/((?!_next/static|...|.well-known|[^/]+\\.txt).*)'],
};
```

This ensures `GET /48285212.txt` completely bypasses localization routing, and Next.js serves the static file directly from `public/`.

**Verification Commands:**
```bash
curl -I https://ghaemplast.com/48285212.txt   # Must return HTTP 200 OK
curl https://ghaemplast.com/48285212.txt      # Must return empty body
```

Do not delete verification files once verified; Enamad performs periodic re-checks. Historical token files (e.g. `56649727.txt`) are retained as well.

### 2.2 Meta Tag (`<meta name="enamad">`)

In `src/app/[locale]/layout.tsx`:

```ts
export async function generateMetadata({ params }) {
  const { locale } = await params;
  const baseUrl = WEBSITE_URL;
  return {
    title: isFa ? branding.companyNameFa : branding.companyName,
    // ...
    other: {
      enamad: "48285212",  // Active verification token
    },
  };
}
```

Next.js automatically renders this as `<meta name="enamad" content="48285212"/>` in the HTML `<head>`. This tag remains permanently in the layout.

**Verification Command:**
```bash
curl -s https://ghaemplast.com/fa | grep enamad
# Output: <meta name="enamad" content="48285212"/>
```

### 2.3 Page Title (Temporary Verification Phase)

Required only during the "Title Verification" approval step in the Enamad administrative portal:

```ts
// Temporary title during verification
const title = isFa
  ? `${branding.companyNameFa} | 48285212`
  : `${branding.companyName} | 48285212`;

return { title, ... };
```

**Verification Command:**
```bash
curl -s https://ghaemplast.com/fa | grep -o '<title>.*</title>'
# Output: <title>Ghaem Plast | 48285212</title>
```

### 2.4 Bare Domain Rewrite (`/` -> `/fa`)

In `src/proxy.ts` at the beginning of `proxy()`:

```ts
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Enamad crawler does not follow 307 redirects -> serve HTML directly
  if (pathname === '/') {
    const target = request.nextUrl.clone();
    target.pathname = '/fa';
    const rewritten = NextResponse.rewrite(target);
    rewritten.headers.set('Cache-Control', 'public, max-age=60, s-maxage=60, stale-while-revalidate=300');
    return rewritten;
  }
  // ... WAF, i18n, etc.
}
```

This rewrite serves the localized homepage content without an HTTP 307 redirect, enabling non-redirect-following crawlers to parse metadata. Once verification is complete, this block can be removed to restore standard redirect behavior.

---

## 3. Step-by-Step Procedure for New Tokens

When a new verification token `XXXXXXXX` is issued by Enamad:

```bash
# 1. File verification
touch platform/apps/web/public/XXXXXXXX.txt

# 2. Meta tag and temporary title
# In src/app/[locale]/layout.tsx:
# Set other.enamad = "XXXXXXXX"
# Set title = `${branding...} | XXXXXXXX`

# 3. Rewrite for non-redirect crawler
# In src/proxy.ts:
# Ensure the if (pathname === '/') rewrite block is active

# 4. Build and deploy storefront
./pixelstack up --build web

# 5. Verify endpoints before requesting verification in Enamad portal
curl -I https://ghaemplast.com/XXXXXXXX.txt
curl -s https://ghaemplast.com/ | grep enamad
curl -s https://ghaemplast.com/ | grep "<title>"

# 6. Click all three verification buttons in the Enamad portal:
# "Verify File Upload" / "Verify Meta Tag" / "Verify Page Title"

# 7. Upon successful verification, proceed to cleanup
```

---

## 4. Post-Verification Cleanup

Only temporary verification hooks should be removed:

| Item | Action |
|------|--------|
| `public/XXXXXXXX.txt` | **Keep permanently** |
| `other.enamad` in `layout.tsx` | **Keep permanently** (with latest token) |
| `| XXXXXXXX` in `title` | **Remove** (restore clean branding title) |
| `if (pathname === '/') rewrite` in `proxy.ts` | **Remove** (restore standard 307 redirect) |

---

## 5. Token History

| Date | Token | Related Commits | Status |
|------|-------|-----------------|--------|
| 2025-08-16 | `56649727` | `e0d81d7f` (meta), `7c0ed712` (.txt matcher), `d4026149` (title), `056abb1e` (rewrite) | Verified |
| 2025-08-18 | `56649727` | `1ed8ff09` (title and rewrite cleanup) | Cleaned |
| 2025-09-01 | `48285212` | `cbaed8db` (all 3 verification methods with new token) | Verified |
| 2025-09-01 | `48285212` | Title and rewrite cleaned; token file and meta tag retained | Cleaned |

---

## 6. Troubleshooting

| Issue | Root Cause | Resolution |
|-------|------------|------------|
| `curl /TOKEN.txt` returns 404 | File missing in `public/` or `matcher` failed to exclude `.txt` | Verify file exists in `platform/apps/web/public/` and matcher allows `[^/]+\.txt` |
| `curl /` returns 307 and Enamad crawler fails | Crawler does not follow 307 redirects | Activate the `/` -> `/fa` rewrite in `src/proxy.ts` |
| Enamad sees stale token after deploy | Edge cache (Varnish / Next.js ISR) | Run `docker compose restart web-frontend varnish` |

---

## 7. Relevant Source Files

- `platform/apps/web/public/*.txt` - Verification token files
- `platform/apps/web/src/app/[locale]/layout.tsx` - Metadata tags and page titles
- `platform/apps/web/src/proxy.ts` - Routing matchers and bare-domain rewrite
- `platform/apps/web/src/config/domains.ts` - Domain definitions and website URLs
