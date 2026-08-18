# چک‌لیست یکپارچه‌سازی Saleor

> تاریخ بررسی: 2026-08-18 — وضعیت: snapshot زنده از دیتابیس‌ها + مرور کد (`platform/apps/api`, `platform/apps/web`)
> معنی: ✅ کامل و تمام | ⚠️ ناقص/گرسانه/مشکل دار | ❌ هنوز یکپارچه نشده

---

## خلاصه وضعیت زیرساخت (بررسی زنده دیتابیس)

| مورد | مقدار | توضیح |
|------|-------|-------|
| نسخه Saleor | `3.23.20` | نسخه پین‌شده در docker-compose |
| دیتابیس | PostgreSQL 15.19 (کانتینر `saleor-db`) | سِرویس `saleor-db` + `saleor-redis` |
| چنل‌ها | `default-channel` (USD) , `channel-pln` (PLN) | هر دو فعال |
| کاتالوگ | ۳۲ محصول، ۷۳ واریانت، ۱۷ دسته، ۲ کالکشن، ۹ نوع ویژگی (۳۹ مقدار)، ۹ product-type، ۷۶ مدیا | دیتای دموی Saleor (نه کاتالوگ واقعی قائم پلاست) |
| انبار | ۸ warehouse، ۵۸۴ رکورد stock | با stock برای همه واریانت‌ها |
| پروموشن/تخفیف | ۹۲ پروموشن، ۱۸۴ قانون؛ ۴۶ قانون تخفیف قیمت فعال؛ **۷۸ ردیف واریانت تخفیف واقعی** (مثلاً White Plimsolls 80→40، Gift card 500 500→300) | از طریق view به استورفرانت می‌رسد |
| کوپن (Voucher) | ۳ کوپن (Free shipping, Big order, Percentage order) | **هیچ مصرفی در کد/چک‌اوت ندارد** |
| Gift card | ۷۸ کارت فعال | **در چک‌اوت/استورفرانت استفاده نشده** |
| سفارش (Saleor) | ۴۶۹ سفارش، ۱۱۷۳ آیتم، ۸۴ چک‌اوت | دیتای دمو + تست |
| کاربر Saleor | ۵۱ کاربر (همه فعال/استاف — دیتای تست) | کاربران واقعی در DB محلی `users` (۱۵) هستند |
| وبهوک | فقط **۱ وبهوک محصول** (فعال) + ۶ event | بدون وبهوک سفارش/چک‌اوت/fulfillment |
| ماده‌الایزویوها | `product_details_view` (۶۴ ردیف) + `products_search_view` (۶۲ ردیف) | هر دو با تمام ستون‌های جدید (قیمت تخفیفی/پایه، سقف تعداد، انتشار) |
| `site_sitesettings.limit_quantity_per_checkout` | **50** | fallback سقف تعداد |
| DB محلی (pixelstack) | ۱۵ کاربر، ۴۸ سفارش (همه `pending`؛ ۲۴ تا `saleor_order_id` دارند)، ۱ نظر، ۶ کیف پول، ۴۴ تراکنش پرداخت، ۳۸ وبهوک ZarinPal، ۰ dead-letter | آینه‌ی سفارش‌ها + پرداخت |

مسیر داده: `Browser → Custom API → (۱) View‌های ماده‌الایز (کاتالوگ/جستجو) + (۲) GraphQL زنده (فقط چک‌اوت/سفارش/ثبت‌نام)`. استورفرانت مستقیم به Saleor وصل نمی‌شود.

---

## ۱. کاتالوگ محصولات (Catalog)

| قابلیت Saleor | وضعیت | کجا | یادداشت |
|---------------|-------|-----|---------|
| لیست محصولات (grid) | ✅ کامل | `products_search_view` → `/api/products` | از `product_details_view`/`products_search_view` در DB سِلیور |
| جزئیات محصول (PDP) | ✅ کامل | `product_details_view` → `GET /api/products/:slug` | ISR 300s + کش چندلایه |
| واریانت‌ها + ویژگی‌ها | ✅ کامل | `variants_json`، `attributes_json` | سلکتورها جنریک (SWATCH/dropdown/…)، ویژگی‌های اطلاعاتی type-aware |
| مدیا/گالری | ✅ کامل | `media_json` از MinIO | — |
| دسته‌بندی | ✅ کامل | `category_name/slug/path` در view | منوی اصلی (mega menu) **هاردکد** است ⚠️ |
| کالکشن | ✅ کامل | از طریق `products_search_view` | فقط ۲ کالکشن دمو |
| استوک/موجودی | ✅ کامل | `total_stock`، `is_available` | در UI سرور fallback به ۹۹۹ وقتی مقدار غایب است ⚠️ |
| تصویر SEO | ✅ کامل | `seo_title/seo_description/thumbnail` | JSON-LD Product schema |

## ۲. قیمت‌گذاری و تخفیف

| قابلیت Saleor | وضعیت | کجا | یادداشت |
|---------------|-------|-----|---------|
| قیمت چنل/ارز | ✅ کامل | `channel_slug` + `currency` در view، چنل از request context | فقط `default-channel` در عمل استفاده می‌شود |
| قیمت تخفیفی واقعی | ✅ کامل | `discounted_price_amount` (fallback `price_amount`) → `min_price` | ۷۸ واریانت در DB تخفیف واقعی دارند؛ در کارت/محصول/سبد خط‌خورده نمایش داده می‌شود |
| قیمت پایه (compare-at) | ✅ کامل | `min/max_price_amount` | منطق مقایسه در همه سرویس‌های لیست مشترک است |
| مالیات (`displayGrossPrices`) | ✅ کامل | `tax_rate/tax_class/charge_taxes/display_gross_prices` | تگل نمایش net+VAT vs gross؛ `src/config/pricing.ts` تک‌منبع |
| ارز نمایش (Toman) | ✅ کامل | `src/config/currency.ts` | ذخیره/پرداخت IRR، نمایش IRT؛ پشتیبانی چنل USD/PLN فقط در داده |
| سقف تعداد هر چک‌اوت | ✅ کامل | `quantity_limit_per_customer` + fallback سایت‌ستینگ ۵۰ | سرور (409) + کلاینت (استپر غیرفعال + هینت) |
| پروموشن قیمت | ✅ کامل (غیرمستقیم) | پروموشن‌ها در `discounted_price_amount` اعمال شده‌اند | استورفرانت پروموشن را به‌صورت تخفیف قیمت می‌بیند |

## ۳. کنترل انتشار (Publication / Listing)

| قابلیت Saleor | وضعیت | کجا | یادداشت |
|---------------|-------|-----|---------|
| `is_published` (منتشر/غیرمنتشر) | ✅ کامل | ستون view + `addItem` سرور | ۳۲ محصول همه منتشرند |
| زمان‌بندی انتشار (`published_at` آینده) | ✅ کامل | فیلتر در سطح view | محصول تا زمان انتشار 404/نامرئی |
| `available_for_purchase_at` | ✅ کامل | `isAvailableForPurchase` + بج Coming soon + رد 409 در سبد | — |
| `visible_in_listings` | ✅ کامل | فیلتر از لیست‌ها/جستجو/پیشنهادها | فقط با لینک مستقیم در دسترس |
| مدیریت انتشار در Dashboard/استورفرانت | ❌ | فقط از پنل Saleor | عمدی — انتشار از Saleor مدیریت می‌شود |

## ۴. جستجو

| قابلیت Saleor | وضعیت | کجا | یادداشت |
|---------------|-------|-----|---------|
| Autocomplete پیشنهاد | ✅ کامل | `products_search_view` (search_vector GIN) → `/api/search/suggestions` | — |
| جستجوی کامل (صفحه results) | ❌ **گپ بزرگ** | صفحه `/search` در وب **وجود ندارد** | سرچ‌بار به `/search?q=` می‌رود → می‌افتد به `[...slug]` → 404 |
| فیلترها (دسته/برند/متریال/قیمت) | ✅ کامل | `/api/products` + `/api/filters/metadata` | — |
| مرتب‌سازی | ✅ کامل | `created_at/price/name/relevance` | — |
| نمایش قیمت در سایدبار فیلتر | ⚠️ | `FilterSidebar.tsx` | علامت `$` هاردکد شده (باید `formatMoney`) |

## ۵. سبد خرید

| قابلیت Saleor | وضعیت | کجا | یادداشت |
|---------------|-------|-----|---------|
| سبد محلی (JSONB + `FOR UPDATE`) | ✅ کامل | `carts` در DB محلی، `cartLocal.service.ts` | گزینه‌ای برای کاربر مهمان/لاگین |
| قیمت و محدودیت از Saleor | ✅ کامل | `getEnrichedProducts` + lateral روی جدول واقعی سلیور | قیمت فروش + سقف + `originalPrice` |
| افزودن/آپدیت با اعتبارسنجی انتشار و سقف | ✅ کامل | `addItem`/`updateItemQuantity` | 409 برای ناموجود/بیش‌ازحد |
| ادغام سبد مهمان→کاربر | ✅ کامل | `mergeGuestCartToUser` (دو لاک در یک تراکنش) | — |
| همگام‌سازی به چک‌اوت Saleor | ✅ کامل | فقط در لحظه چک‌اوت | سبد محلی آینه چک‌اوت سلیور نیست |

## ۶. چک‌اوت و پرداخت

| قابلیت Saleor | وضعیت | کجا | یادداشت |
|---------------|-------|-----|---------|
| `checkoutCreate` + `checkoutLines*` | ✅ کامل | `cart-service/queries.js` (GraphQL زنده) | — |
| آدرس ارسال/ایمیل | ✅ کامل | `checkoutShippingAddressUpdate` | فرم ۴ مرحله‌ای + OTP |
| روش‌های ارسال | ✅ کامل | `availableShippingMethods` از سبد | — |
| `checkoutDeliveryMethodUpdate` | ✅ کامل | — | — |
| `checkoutComplete` | ✅ کامل | `checkout-complete.service.js` | فقط بعد از موفقیت پرداخت |
| `transactionInitialize` (ZarinPal) | ✅ کامل | `transaction.service.js` + `zarinpal.gateway.ts` | مقدار پرداخت به ارز ذخیره‌شده (IRR) |
| وبهوک پرداخت + state machine | ✅ کامل | `payment_webhooks` (۳۸ ردیف)، `payment_transactions` (۴۴) | پوشش TOCTOU callback |
| پرداخت نقدی (COD) | ⚠️ | `CheckoutClient.tsx` | گیت‌وی `cod` هاردکد است، از backend نمی‌آید |
| کوپن/تخفیف در چک‌اوت | ❌ | — | هیچ استفاده‌ای از voucher در کد نیست |

## ۷. سفارش‌ها

| قابلیت Saleor | وضعیت | کجا | یادداشت |
|---------------|-------|-----|---------|
| آینه سفارش در DB محلی | ✅ کامل | `orders` + `order_items` + `order_status_history` | ۴۸ سفارش؛ فیلد `saleor_order_id` |
| ساخت سفارش Saleor | ✅ کامل | `checkoutComplete` در زمان پرداخت | — |
| Reconciliation (مطابقت پرداخت↔سفارش) | ✅ کامل | کرون `setInterval` هر ۵ دقیقه + جدول `failed_reconciliations` (dead-letter) | در حال حاضر ۰ خطا |
| داشبورد ریسالیلیشن | ✅ کامل | `GET /api/reconciliation` | — |
| همگام‌سازی وضعیت سفارش از Saleor | ⚠️ **گپ** | بدون وبهوک `OrderCreated/Updated` | همه ۴۸ سفارش محلی `pending`‌اند چون هیچ به‌روزرسانی از سلیور نمی‌رسد |
| Fulfillment (ارسال واقعی) | ❌ | بدون وبهوک/سرویس fulfillment | — |
| Refund به سلیور | ⚠️ | `granted refund` جدول دارد؛ ریسک refund race پوشش داده شده | سینک دوطرفه کامل نیست |
| ارسال وضعیت به سرویس‌های بعدی | ❌ | — | — |

## ۸. مشتریان و احراز هویت

| قابلیت Saleor | وضعیت | کجا | یادداشت |
|---------------|-------|-----|---------|
| `accountRegister` | ✅ کامل | `saleor.client.js` | ساخت کاربر در Saleor هنگام ثبت‌نام |
| `updateMetadata` | ✅ کامل | — | ابرداده سفارشی کاربر |
| پروفایل/نشست‌ها | ✅ کامل (محلی) | `/api/me`, `/api/sessions`, RBAC | در DB محلی، نه Saleor |
| ورود با رمز عبور Saleor | ⚠️ | فقط OTP/لاگین محلی | `tokenCreate` فقط برای ادمین استفاده می‌شود |

## ۹. وبهوک‌ها

| قابلیت Saleor | وضعیت | کجا | یادداشت |
|---------------|-------|-----|---------|
| وبهوک محصول (created/updated/deleted/media) | ✅ کامل | `POST /api/webhooks/saleor/product` | ریفرش هر دو view + پاک‌سازی کش + ISR + Varnish PURGE؛ HMAC با `timingSafeEqual`؛ fallback برای `slug` نامعلوم |
| وبهوک سفارش | ❌ | — | علت اصلی همگام‌نشدن وضعیت سفارش |
| وبهوک چک‌اوت | ❌ | — | — |
| وبهوک fulfillment/stock | ❌ | — | — |

## ۱۰. امکانات تکمیلی (اضافی/سفارشی)

| قابلیت | وضعیت | یادداشت |
|---------|-------|---------|
| محصولات مرتبط/پیشنهاد | ✅ کامل | `/api/recommendations/*` از view |
| مقایسه محصولات | ✅ کامل | `/api/products/compare` از view |
| نظرات/امتیازات | ✅ کامل (سفارشی) | Saleor نظرسنجی ندارد؛ جدول `reviews` محلی (۱ نظر فعلی) |
| کیف پول | ✅ کامل (سفارشی/محلی) | ۶ کیف پول، ۰ تراکنش؛ **به سفارش‌های Saleor متصل نیست** |
| CMS/Strapi + Artemis | ✅ کامل | بلاک‌های صفحه از Strapi، داده‌ی محصول از Saleor |
| Gift cards | ❌ | در Saleor موجودند (۷۸) ولی در چک‌اوت استفاده نمی‌شوند |
| Voucher/کوپن | ❌ | ۳ کوپن موجود؛ صفر مصرف در کد |
| پیش‌فروش/Preorder | ❌ | — |
| رزرو انبار (reservation) | ❌ | جدول‌ها موجودند، استفاده‌ای نمی‌شود |
| اپ‌های نصب‌شده Saleor | ❌ | `app_app` خالی |
| شخصی‌سازی (recommendation بر اساس تاریخچه) | ❌ | فقط دسته‌بندی‌محور |

---

## نتیجه‌گیری

### کاملاً تمام‌شده (بدون کار مانده)
1. خواندن کاتالوگ (محصول/واریانت/ویژگی/مدیا/دسته/کالکشن) از طریق ماده‌الایزویوها
2. قیمت‌گذاری چندچنلی + ارز + مالیات (`displayGrossPrices`) + نمایش Toman
3. **تخفیف واقعی** (قیمت فروش + قیمت پایه خط‌خورده) در کارت/محصول/سبد
4. **سقف تعداد هر چک‌اوت** (سرور 409 + کلاینت)
5. **کنترل انتشار** (زمان‌بندی انتشار، در دسترس‌بودن خرید، نمایش در لیست‌ها)
6. جستجوی پیشنهاد (autocomplete) + فیلتر + مرتب‌سازی
7. چک‌اوت کامل → `checkoutCreate` → پرداخت ZarinPal → `checkoutComplete`
8. ریسالیلیشن خودکار + dead-letter
9. ثبت‌نام کاربر در Saleor (`accountRegister`)
10. وبهوک محصول (ریفرش view + کش + ISR + Varnish)

### ناقص/گپ‌های مهم (باید زودتر حل شود)
1. **صفحه `/search` وجود ندارد** — سرچ‌بار به 404 می‌خورد (بالاترین اولویت UX)
2. **وبهوک سفارش ندارد** → وضعیت سفارش‌ها در DB محلی همیشه `pending` می‌ماند؛ ۲۴ سفارشِ بدون `saleor_order_id` هم به سلیور نرسیده‌اند (نقدی؟)
3. کوپن (Voucher) و Gift card در چک‌اوت استفاده نمی‌شوند
4. `$` هاردکد در `FilterSidebar.tsx` و `SearchBar.tsx`
5. منوی مگا + Cross-sell هاردکد
6. گیت‌وی COD هاردکد در کلاینت
7. Refund/fulfillment سینک دوطرفه کامل با Saleor نیست

### دقت‌های دیتابیس
- ماده‌الایزویوها هر دو ساخته‌شده و ستون‌های جدید (تخفیف/سقف/انتشار) را دارند ✅
- `min_price=40`, `min_price_amount=80` برای White Plimsolls → منطق compare-at درست کار می‌کند ✅
- `variants_json` مقدار `quantity_limit_per_customer=null` و `price=300/price_amount=500` (Gift card 500) ✅
- کرون ریسالیلیشن فعال است و `failed_reconciliations` خالی است ✅