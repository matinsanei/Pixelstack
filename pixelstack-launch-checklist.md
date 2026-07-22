# PixelStack — چک‌لیست کامل پیش از Launch
### تمرکز: Concurrency، Race Condition، Payment Integrity

---

## 🔴 بخش ۱ — Idempotency (بحرانی‌ترین بخش)

### 1.1 Payment Callback Idempotency
- [ ] `UNIQUE INDEX` روی `(authority, tx_id)` در جدول `payment_transactions` ساخته شده
- [ ] تست: همون callback URL رو با curl، ۵ بار **پشت‌سرهم و سریع** بفرست — فقط یک بار باید order بسازه
- [ ] تست: همون callback رو با ۲ درخواست **دقیقاً هم‌زمان** (با یه اسکریپت async، نه sequential) بفرست
- [ ] چک شده: اگه callback تکراری اومد، پاسخ همون نتیجه‌ی قبلی رو برمی‌گردونه (نه خطا، نه order جدید)
- [ ] لاگ می‌شه هر بار که یه callback تکراری تشخیص داده شد (برای مانیتورینگ حملات احتمالی)

### 1.2 Order Creation Idempotency
- [ ] هر order یه `client_reference_id` یا مشابه داره که از سمت frontend یک‌بار تولید می‌شه (نه هر retry، یه ID جدید)
- [ ] دکمه‌ی پرداخت بعد از اولین کلیک، **در سطح UI هم غیرفعال** می‌شه (جلوگیری از double-click ساده)
- [ ] تست: کاربر روی دکمه‌ی پرداخت خیلی سریع ۲ بار کلیک کنه — فقط یک checkout ساخته بشه

### 1.3 Lazy User Creation Idempotency
- [ ] `UNIQUE constraint` روی `users.email` یا `users.id` که به Saleor نگاشت می‌شه
- [ ] تست: دو تا request هم‌زمان برای همون کاربر که هنوز در Saleor نداره — فقط یک Saleor customer ساخته بشه
- [ ] چک شده: race condition بین «چک کردن saleor_connected» و «ست کردن saleor_connected = true» با یه transaction یا lock مدیریت می‌شه (نه دو تا query جدا بدون lock)

---

## 🟠 بخش ۲ — Atomicity (پول کسر شد ولی چیزی ثبت نشد)

- [ ] سناریو: ZarinPal verify موفق ✅ ولی `checkoutComplete` در Saleor fail ❌ — این حالت شناسایی و retry می‌شه
- [ ] یه **cron job / scheduled job** هست که هر ۵-۱۰ دقیقه چک می‌کنه: کدوم local order ها `paid` هستن ولی Saleor order ندارن
- [ ] این job، خودکار retry می‌کنه (با محدودیت تعداد تلاش، مثلاً ۵ بار، بعد alert می‌فرسته)
- [ ] یه Dead Letter مشخص (حتی یه جدول ساده `failed_reconciliations`) برای مواردی که بعد از چند تلاش هنوز fail هستن
- [ ] Alert (حتی یه پیام تلگرام ساده به خودت) وقتی یه order بیش از X دقیقه در حالت "paid ولی no Saleor order" مونده

---

## 🟡 بخش ۳ — Race Conditions در Inventory / Cart

- [ ] تست: دو کاربر هم‌زمان آخرین واحد موجودی یه محصول رو بخرن — فقط یکی موفق بشه، اون یکی پیام "موجودی تمام شد" ببینه
- [ ] بررسی شده: آیا چک موجودی و کسر موجودی در **یک تراکنش اتمیک** انجام می‌شه، یا بین «چک کردن» و «کسر کردن» یه فاصله‌ی زمانی هست؟ (Time-of-check to time-of-use bug)
- [ ] تست: کاربر آیتمی رو به سبد اضافه کنه، تب رو ببنده، از تب دیگه دوباره باز کنه — سبد درست sync باشه
- [ ] تست: کاربر مهمان (guest) خرید کنه، بعد لاگین کنه — سبد guest با سبد کاربر ادغام بشه، نه گم بشه

---

## 🟢 بخش ۴ — Network / Timeout Failures

- [ ] سناریو: کاربر پرداخت کرد، اینترنتش قطع شد قبل از ریدایرکت — webhook مستقل از ZarinPal این حالت رو پوشش می‌ده
- [ ] Callback URL از بیرون (نه فقط از داخل شبکه‌ی داخلی) قابل‌دسترسیه و تست شده
- [ ] Timeout مشخص برای هر فراخوانی خارجی تنظیم شده (ZarinPal API، Saleor GraphQL) — نه منتظر ماندن نامحدود
- [ ] اگه Saleor API موقتاً down باشه، پیام خطای مشخص و قابل‌فهم به کاربر نشون داده می‌شه (نه crash سفید)
- [ ] Retry logic برای فراخوانی‌های GraphQL به Saleor (با exponential backoff) وجود داره

---

## 🔵 بخش ۵ — امنیت پرداخت

- [ ] **توکن `SALEOR_PAYMENT_APP_TOKEN` rotate شده** (چون قبلاً در مستندات expose شده بود)
- [ ] هیچ secret واقعی در مستندات، کد commit‌شده، یا log قابل‌مشاهده نیست
- [ ] مبلغ پرداخت **همیشه** از Saleor checkout خونده می‌شه، هرگز از درخواست کلاینت یا callback
- [ ] `txId` و `Authority` قبل از verify، از دیتابیس محلی خونده می‌شن (نه صرفاً از query string اعتماد بشه)
- [ ] HTTPS اجباریه برای callback URL (نه HTTP)
- [ ] Rate limiting روی endpoint های `/api/payments/*` (جلوگیری از brute-force یا spam callback)

---

## 🟣 بخش ۶ — Reconciliation و مانیتورینگ

- [ ] یه گزارش روزانه/ساعتی: تعداد paid orders در سیستم محلی در مقابل تعداد orders واقعی در Saleor — باید برابر باشن
- [ ] Log کامل هر مرحله‌ی پرداخت (checkout created → redirected → callback received → verified → order completed) با timestamp
- [ ] یه dashboard ساده یا حتی یه query آماده برای دیدن سریع "orders گیرکرده" (paid but no fulfillment, paid but no Saleor order)

---

## ⚪ بخش ۷ — سناریوهای تست دستی قبل از Launch

اجرا کن و چک‌باکس بزن:

- [ ] خرید موفق کامل (کارت معتبر، اینترنت پایدار)
- [ ] لغو پرداخت توسط کاربر در صفحه‌ی ZarinPal
- [ ] پرداخت با موجودی ناکافی کارت
- [ ] بستن مرورگر بلافاصله بعد از پرداخت موفق (قبل از ریدایرکت)
- [ ] رفرش کردن صفحه‌ی callback (آیا order دوباره ساخته می‌شه؟)
- [ ] خرید هم‌زمان دو کاربر مختلف از همون محصول با موجودی محدود
- [ ] خرید به‌عنوان guest، سپس تلاش برای لاگین با همون ایمیل
- [ ] ارسال یه callback جعلی دستی (با txId نامعتبر) — باید reject بشه
- [ ] قطع عمدی اتصال دیتابیس Saleor حین `checkoutComplete` — چک کن سیستم چطور recover می‌کنه
- [ ] تست با VPN/لوکیشن‌های مختلف (مشکلات احتمالی geo-blocking در ZarinPal)

---

## نحوه‌ی استفاده با AI برای نوشتن تست

برای هر بخش بالا، این پرامپت رو به AI بده (مثال برای بخش Idempotency):

> "یه integration test برای این سناریو بنویس: دو درخواست HTTP دقیقاً هم‌زمان (با Promise.all، نه sequential) به endpoint callback پرداخت با همون txId ارسال بشه. تست باید تایید کنه که فقط یک order در دیتابیس ساخته شده و دومی همون نتیجه‌ی اولی رو برمی‌گردونه، نه خطا و نه order تکراری."

این الگو رو برای هر چک‌باکس تکرار کن — مشخص، قابل‌تست، و قابل‌تایید خودکار.

---

*آخرین بروزرسانی: قبل از launch نسخه‌ی Lite — این چک‌لیست رو نگه دار و برای نسخه‌های بعدی هم استفاده کن.*
