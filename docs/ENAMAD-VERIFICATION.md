# تایید اینماد (Enamad) — راهنمای پیاده‌سازی در PixelStack Enterprise

> دامنه: `ghaemplast.com`  
> آخرین توکن تایید شده: `48285212` (شهریور ۱۴۰۴)  
> توکن قبلی: `56649727`  
> محل پیاده‌سازی: `platform/apps/web`

---

## ۱. اینماد چیست و چرا ۳ روش تایید دارد؟

اینماد (enamad.ir) برای احراز مالکیت دامنه سه روش موازی پیشنهاد می‌دهد. در این پروژه هر سه را هم‌زمان پیاده کردیم تا کرالر اینماد با هر رفتاری تایید شود:

| روش | شرط اینماد | محل پیاده‌سازی |
|-----|------------|----------------|
| **فایل** | فایل خالی `TOKEN.txt` در ریشه سایت → `https://ghaemplast.com/TOKEN.txt` در دسترس باشد | `platform/apps/web/public/TOKEN.txt` |
| **متاتگ** | در `<head>` صفحه اصلی `https://ghaemplast.com/` تگ `<meta name="enamad" content="TOKEN" />` باشد | `src/app/[locale]/layout.tsx` → `generateMetadata().other.enamad` |
| **عنوان صفحه** | عبارت `TOKEN` در `<title>` صفحه اصلی باشد (موقت) | `src/app/[locale]/layout.tsx` → `generateMetadata().title` |

> **نکته مهم:** کرالر اینماد `http://ghaemplast.com/` را **بدون دنبال کردن ریدایرکت** می‌خواند. سایت ما به‌صورت پیش‌فرض `/` را با `307` به `/fa` ریدایرکت می‌کند (next-intl). اگر کرالر ریدایرکت را دنبال نکند، هرگز `<head>` را نمی‌بیند. به همین دلیل یک `rewrite` موقت لازم است.

---

## ۲. پیاده‌سازی هر روش

### ۲.۱ فایل `TOKEN.txt`

```bash
# فایل خالی بساز — محتوا مهم نیست، فقط وجود فایل و 200 OK مهم است
touch platform/apps/web/public/48285212.txt
```

**چرا کار می‌کند؟**

`src/proxy.ts` در `config.matcher` الگوی `[^/]+\.txt` را از middleware خارج کرده:

```ts
export const config = {
  matcher: ['/((?!_next/static|...|.well-known|[^/]+\\.txt).*)'],
};
```

→ درخواست `GET /48285212.txt` اصلاً وارد i18n نمی‌شود و Next.js آن را مستقیم از `public/` سرو می‌کند. این فیکس در کامیت `7c0ed712` اضافه شد.

**تست:**
```bash
curl -I https://ghaemplast.com/48285212.txt   # باید 200 باشد
curl https://ghaemplast.com/48285212.txt      # باید خالی باشد
```

فایل را **حذف نکنید** — اینماد گاهی دوباره چک می‌کند. فایل‌های قدیمی (`56649727.txt`) هم نگه داشته شده‌اند.

### ۲.۲ متاتگ `<meta name="enamad">`

در `src/app/[locale]/layout.tsx`:

```ts
export async function generateMetadata({ params }) {
  const { locale } = await params;
  const baseUrl = WEBSITE_URL;
  return {
    title: isFa ? branding.companyNameFa : branding.companyName,
    // ...
    other: {
      enamad: "48285212",  // ← توکن فعلی
    },
  };
}
```

Next.js این را به `<meta name="enamad" content="48285212" />` در `<head>` تبدیل می‌کند. این تگ **دائمی** است و بعد از تایید هم باقی می‌ماند.

**تست:**
```bash
curl -s https://ghaemplast.com/fa | grep enamad
# <meta name="enamad" content="48285212"/>
```

### ۲.۳ عنوان صفحه (موقت)

فقط برای مرحله «تایید عنوان» لازم است. بعد از تایید باید حذف شود:

```ts
// موقت — بعد از تایید حذف شود
const title = isFa
  ? `${branding.companyNameFa} | 48285212`
  : `${branding.companyName} | 48285212`;

return { title, ... };
```

**تست:**
```bash
curl -s https://ghaemplast.com/fa | grep -o '<title>.*</title>'
# <title>قائم پلاست | 48285212</title>
```

### ۲.۴ ری‌رایت دامنه لخت `/` → `/fa` (موقت)

در `src/proxy.ts` ابتدای `proxy()`:

```ts
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Enamad: کرالر ریدایرکت را دنبال نمی‌کند → HTML را مستقیم سرو کن
  if (pathname === '/') {
    const target = request.nextUrl.clone();
    target.pathname = '/fa';
    const rewritten = NextResponse.rewrite(target);
    rewritten.headers.set('Cache-Control', 'public, max-age=60, s-maxage=60, stale-while-revalidate=300');
    return rewritten;
  }
  // ... WAF, i18n, ...
}
```

این بلاک فقط تا زمان تایید لازم است. بعد از تایید حذف می‌شود و رفتار عادی `307 / → /fa` برمی‌گردد.

---

## ۳. چک‌لیست گام‌به‌گام برای توکن جدید

فرض کن اینماد توکن جدید `XXXXXXXX` داد:

```bash
# ۱. فایل
touch platform/apps/web/public/XXXXXXXX.txt

# ۲. متاتگ + عنوان موقت
# src/app/[locale]/layout.tsx → other.enamad = "XXXXXXXX"
# و title = `${branding...} | XXXXXXXX`

# ۳. ری‌رایت
# src/proxy.ts → بلاک if (pathname === '/') را اضافه کن (از کامیت cbaed8db کپی کن)

# ۴. بیلد و دیپلوی
./pixelstack up --build web

# ۵. تست قبل از کلیک در پنل اینماد
curl -I https://ghaemplast.com/XXXXXXXX.txt
curl -s https://ghaemplast.com/ | grep enamad
curl -s https://ghaemplast.com/ | grep "<title>"

# ۶. در پنل اینماد هر سه دکمه را بزن:
# "تایید بارگذاری" / "تایید متاتگ" / "تایید عنوان"

# ۷. بعد از تایید سبز → پاکسازی (بخش ۴)
```

---

## ۴. پاکسازی بعد از تایید

> **فقط این دو مورد حذف می‌شوند؛ بقیه می‌مانند.**

| چه چیزی | بماند یا حذف؟ |
|---------|---------------|
| `public/XXXXXXXX.txt` | **بماند** |
| `other.enamad` در `layout.tsx` | **بماند** (با آخرین توکن) |
| `| XXXXXXXX` در `title` | **حذف** — به `branding.companyNameFa` برگردان |
| `if (pathname === '/') rewrite` در `proxy.ts` | **حذف** |

کامیت نمونه پاکسازی: `1ed8ff09` (`revert(web): remove Enamad temporary title suffix and bare-domain rewrite`)

```bash
# layout.tsx را به حالت عادی برگردان:
title: isFa ? branding.companyNameFa : branding.companyName,

# proxy.ts → بلاک Enamad verification را کامل حذف کن
```

---

## ۵. تاریخچه توکن‌ها

| تاریخ | توکن | کامیت‌های مرتبط | وضعیت |
|-------|------|----------------|-------|
| ۱۴۰۴/۰۵/۲۵ | `56649727` | `e0d81d7f` (متاتگ), `7c0ed712` (.txt matcher), `d4026149` (عنوان), `056abb1e` (ری‌رایت) | تایید شد |
| ۱۴۰۴/۰۵/۲۷ | `56649727` | `1ed8ff09` پاکسازی عنوان و ری‌رایت | پاکسازی |
| ۱۴۰۴/۰۶/۱۰ | `48285212` | `cbaed8db` هر سه روش با توکن جدید | تایید شد |
| ۱۴۰۴/۰۶/۱۰ | `48285212` | کامیت فعلی — پاکسازی عنوان و ری‌رایت، نگهداری متاتگ و فایل | پاکسازی |

---

## ۶. عیب‌یابی

| مشکل | دلیل احتمالی |
|------|--------------|
| `curl /TOKEN.txt` → 404 | فایل در `public/` نیست یا `matcher` آن را exclude نکرده |
| `curl /` → 307 و اینماد متاتگ را نمی‌بیند | بلاک rewrite در `proxy.ts` جا افتاده |
| `curl /fa` متاتگ را دارد ولی `curl /` ندارد | بدون rewrite، `/` ریدایرکت است نه HTML — طبیعی است، rewrite را اضافه کن |
| بعد از دیپلوی هنوز توکن قدیمی دیده می‌شود | کش Varnish/Next ISR — `Cache-Control` را چک کن یا `docker compose restart web-frontend varnish` |

---

## ۷. فایل‌های مرتبط

- `platform/apps/web/public/*.txt` — فایل‌های تایید
- `platform/apps/web/src/app/[locale]/layout.tsx` — متاتگ و عنوان
- `platform/apps/web/src/proxy.ts` — matcher و rewrite
- `platform/apps/web/src/config/domains.ts` — `WEBSITE_URL` و `DOMAIN_NAME`
