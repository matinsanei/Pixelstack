## ✅ رفع مشکل A/B Testing – تحلیل و راه‌حل

### 🐛 مشکل: خطای `Test not found` هنگام استفاده از `/api/ab-tests/resolve`

در حین تست A/B Testing، با وجود ایجاد موفقیت‌آمیز تست، endpoint `resolve` همیشه خطای `{"error":"Test not found"}` برمی‌گرداند، در حالی که `track` و `stats` به درستی کار می‌کردند.  

### 🔍 علت اصلی: تداخل مسیرها (route order) در Express

Express مسیرها را **به ترتیب تعریف شده** ارزیابی می‌کند. در کد اولیه، مسیر داینامیک `/:id` **قبل از** مسیر ثابت `/resolve` تعریف شده بود:

```typescript
// اشتباه: داینامیک قبل از ثابت
abTestingRouter.get('/:id', ...)    // این مسیر با هر چیزی مثل /resolve مطابقت دارد
abTestingRouter.get('/resolve', ...) // هیچوقت اجرا نمی‌شود
```

وقتی درخواستی مثل `GET /api/ab-tests/resolve?testId=...&userId=...` می‌رسد، Express ابتدا مسیر `/:id` را می‌بیند و `resolve` را به عنوان پارامتر `id` در نظر می‌گیرد (یعنی `req.params.id = "resolve"`). سپس در کنترلر `/:id` به دنبال تست با شناسه `"resolve"` می‌گردد که وجود ندارد و خطای `Test not found` برمی‌گردد.

### ✅ راه‌حل: ترتیب صحیح مسیرها

مسیرهای **ثابت** (static) مانند `/resolve`، `/stats`، `/track` و... باید **قبل از مسیرهای داینامیک** (`/:id`) قرار گیرند:

```typescript
// درست: ثابت‌ها جلوتر
abTestingRouter.get('/resolve', ...)    // اول
abTestingRouter.get('/:id/stats', ...)  // دوم (مسیر خاص)
abTestingRouter.get('/:id', ...)        // آخر (مسیر عام)
```

به این ترتیب درخواست `/resolve` توسط اولین مسیر و درخواست `/some-uuid` توسط مسیر داینامیک پردازش می‌شود.

### 🧩 وجود دو فایل `ab-testing.routes.ts`

در پروژه به طور تصادفی دو نسخه از فایل `ab-testing.routes.ts` وجود داشت:
- یکی در `src/routes/ab-testing.routes.ts` (با مسیر `../config/logger.js`)
- دیگری در `src/routes/ab-testing.routes.ts` (با مسیر `../../config/logger.js` و محتوای متفاوت)

این دو فایل باعث سردرگمی و اثرگذاری همزمان می‌شدند. پس از یکی‌سازی و استفاده از نسخه صحیح که دارای `logger.info('[AB-TEST] /resolve route hit')` بود، مشکل حل شد.

### 📝 جمع‌بندی نکات کلیدی

- **ترتیب routeها در Express حیاتی است** – همیشه مسیرهای ثابت و خاص را قبل از مسیرهای داینامیک و عام قرار دهید.
- **برای جلوگیری از تداخل، می‌توان از regex در مسیرهای داینامیک استفاده کرد** (مثل `/:id([0-9a-f-]+)`) تا فقط UUID واقعی را بپذیرد.
- **ابزارهای دیباگ** مانند لاگ در ابتدای هر route به سرعت نشان می‌دهند که کدام route اجرا شده است.
- **بهبود ساختار فایل**: بهتر است routeهای A/B Testing در یک فایل منفرد و با کامنت‌های واضح دسته‌بندی شوند.

### 🎯 نتیجه نهایی

با اصلاح ترتیب routeها، اکنون endpoint `/resolve` به درستی کار می‌کند و واریانت مناسب را برای هر کاربر به صورت قطعی (با هش FNV-1a) برمی‌گرداند.

```bash
$ curl "http://localhost:3100/api/ab-tests/resolve?testId=...&userId=alice"
{"success":true,"variantId":"A"}
```

سیستم A/B Testing کاملاً عملیاتی و پایدار است. 🚀