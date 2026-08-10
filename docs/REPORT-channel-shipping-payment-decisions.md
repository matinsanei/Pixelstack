# گزارش بررسی — کانال، متد شیپینگ و درگاه پرداخت در PixelStack Enterprise

> تاریخ: 2026-08-10 (ویرایش ۲ — اصلاح بر اساس بازبینی عمیقتر و تستهای موفق کاربر)
> نوع: بررسی استاتیک کد + استخراج دلایل از مموری و مستندات پروژه
> موضوع: آیا تغییر کانال/شیپینگ/درگاه در Saleor بکاند را میشکند؟ چرا اینها به این شکل انتخاب شدهاند؟

---

## اصلاحیه (ویرایش ۲) — پاسخ به «آخرین تستها کار میکرد»

**ادعای کاربر درست است:** در تستهای اخیر، آدرس پستی، مشتری (کاربر)، ایمیل و سفارش همگی در پنل Saleor ثبت میشدند. بازبینی عمیقتر نشان داد چرا این اتفاق میافتد و چرا سفارشها با وجود تنظیمنشدن متد شیپینگ ساخته میشدند:

1. **Custom API این فیلدها را واقعاً به Saleor میفرستد** (شواهد در §۲.۲):
   - `updateCartEmail` → `checkoutEmailUpdate`
   - `updateCartAddresses` → `checkoutBillingAddressUpdate` + `checkoutShippingAddressUpdate` (آدرس **واقعی** از متادیتای کارت)
   - `ensureSaleorCustomer` + `attachCustomerToCheckout` → اتصال مشتری به checkout
   - `transactionCreate` → تزریق تراکنش (با توکن Payment App)
   - `checkoutComplete` → ساخت سفارش
2. **دلیل موفقیت تستها:** محصولات seed شده (مثل «White Parrot Cushion») متعلق به Product Type «Simple» (pk=22) هستند که `is_shipping_required=False` دارد (منبع: `populatedb_data.json`). Saleor برای خطوطی که shipping-required نیستند **اصلاً متد شیپینگ را بررسی نمیکند** (`is_shipping_required(lines)` → `any(line.product_type.is_shipping_required)` → False → شاخهی `clean_checkout_shipping` اجرا نمیشود). پس `checkoutComplete` بدون خطا رد میشود.
3. **نتیجهی واقعی این تستها:** در سفارش Saleor **هیچ متد شیپینگ و هیچ هزینهی ارسالی وجود ندارد** — هزینهی ارسالی که در checkout نمایش داده میشود (Standard $0 / Express $15) فقط در متادیتای سفارش لوکال است و هرگز به Saleor نمیرسد.
4. **خطای بالقوه کجا خود را نشان میدهد؟** به محض ساخت محصولی با `is_shipping_required=True` (حالت عادی فروشگاه واقعی)، `checkoutComplete` با خطای «Shipping method is not set» شکست میخورد، چون Custom API هرگز `checkoutDeliveryMethodUpdate` صدا نمیزند. بهعلاوه زون شیپینگ seed شده فقط کشورهای `US,CA,BR,AR,MX,UY,CL,PE,VE` را پوشش میدهد (نه IR) و آدرسها با `country:'IR'` ست میشوند — یعنی حتی با تلاش دستی هم متد معتبری برای IR وجود ندارد.

---

## خلاصه اجرایی

| حوزه | وضعیت | هاردکد؟ | ریسک تغییر |
|---|---|---|---|
| **کانال (Channel)** | کل بکاند به slug کانال `default-channel` قفل است | ✅ بله (SQL مستقیم + رشته لیترال) | **بالا** — تغییر slug کانال = خالی شدن همه دیدها → فروشگاه بدون محصول |
| **متد شیپینگ** | آدرس/ایمیل/مشتری **واقعی** به Saleor میروند؛ اما انتخاب متد شیپینگ فقط mock/محلی است | ⚠️ جزئی (mock لیست؛ خود متد به Saleor ارسال نمیشود) | **متوسط** — برای محصولات non-shippable (تایپ Simple) کار میکند؛ برای محصولات shipping-required `checkoutComplete` شکست میخورد |
| **درگاه پرداخت** | جدول + رجیستری، از سمت Saleor هاردکد نیست | ⚠️ جزئی (رجیستری ۳ slug، URL زارینپال، `'IRR'`) | **کم** — معماری ماژولار، افزودن گیتوی = ردیف DB + رجیستری |

---

## ۱. کانال (Channel) — پاشنهی آشیل

### ۱.۱ وضعیت فعلی (چه چیزی پشت «دوتا کانال پیشفرض» است)

Saleor هنگام `populatedb` دو کانال seed میسازد — اما **اسم با slug تفاوت دارد**:

| کانال | نام (ادمین) | slug (کد/API) | ارز | کشور |
|---|---|---|---|---|
| pk=1 | `Channel-USD` | **`default-channel`** | USD | US |
| pk=2 | `Channel-PLN` | `channel-pln` | PLN | PL |

- منبع: `saleor-core/saleor/static/populatedb_data.json:9040-9061` و `saleor-core/saleor/core/utils/random_data.py:1250-1263`.
- در `random_data.py:1254` کانال اول با `slug=settings.DEFAULT_CHANNEL_SLUG` ساخته میشود؛ در `saleor-platform/common.env` مقدار `DEFAULT_CHANNEL_SLUG=default-channel` است.
- **نتیجه:** بکاند با `default-channel` کار میکند چون «بهصورت تصادفی» slug کانال USD همین است. کانال PLN در هیچکجای کد پلتفرم **هیچ** ارجاعی ندارد — یک artifact دادهی seed است.

### ۱.۲ نقشه کامل قفل شدن روی `default-channel`

| محل | نوع | فایل:خط |
|---|---|---|
| **Materialized views (خطرناکترین)** — JOIN مستقیم SQL | ثابت در سورس | `platform/apps/api/src/db/view-ddl.ts:35` و `:156` |
| env `CHANNEL` | سیستمی | `platform/apps/api/src/config/index.ts:22` (fallback)، `.env`، `platform/apps/api/.env.local:16` |
| compose env برای saleor | سیستمی | `docker-compose.yml:1460` (`SALEOR_CHANNEL`) و `saleor-platform/common.env:2` (`DEFAULT_CHANNEL_SLUG`) |
| Checkout (کاربر/admin) | رشته لیترال | `cartUnified.controller.ts:15/217/282/362` |
| Payment callback | رشته لیترال | `payment.routes.ts:350` |
| Reconciliation | رشته لیترال | `reconciliation.service.ts:87` |
| Admin orders (GraphQL) | رشته لیترال | `services/admin/operations.service.ts:25` |
| Saleor user lazy-init | رشته لیترال | `services/saleor-user.service.ts:68` |
| هدر `Saleor-Channel` (layout enrichment) | env + fallback | `services/layout.service.js:31` |

### ۱.۳ چرا به این شکل شده؟ (دلیل انتخاب، نه باگ)

- **پیشفرضِ خود Saleor**: `DEFAULT_CHANNEL_SLUG` در `saleor-core/saleor/settings.py:812` بهصورت built-in روی `default-channel` است. تیم توسعه از همان slug seed استفاده کرد و چون «کار میکرد»، هیچوقت چندکاناله/پارامتریزه نشد.
- **تصمیم مکتوب در مموری (2026-08-09)**: در بررسی «عمومی بودن» ویژگی attributes، صراحتاً بهعنوان **caveat مستند** ثبت شد: «`default-channel` در هر دو view DDL هاردکد است؛ محصولات منتشرشده به کانال جدید SALEOR در views ظاهر نمیشوند؛ پارامتریزهسازی چندکاناله *پیشنهاد شد و منتظر تصمیم کاربر است*». (منبع: checkpoint ses_01dbadf0bffe3lHgkRYsfyWHuU §7/§10)
- یعنی این هاردکد یک oversight نیست؛ یک **trade-off شناختهشده** است که تصمیم آن باز گذاشته شده.

### ۱.۴ اگر کانال را در Saleor عوض کنی چه میشود؟

| نوع تغییر | نتیجه |
|---|---|
| فقط تغییر **اسم** نمایشی (slug دستنخورده) | ❌ مشکلی نیست چون slug همان `default-channel` میماند |
| تغییر **slug** کانال فعال | ✅ **میشکند** — هر دو materialized view خالی میشوند (JOIN کانال را پیدا نمیکند) → لیست/جستجو/جزئیات/قیمت/کامپر همه بیفیلتر میمانند |
| سوییچ به کانال PLN (`channel-pln`) | ✅ **میشکند** — دلایل بالا + checkout با خطای invalid-channel |
| افزودن کانال **جدید** | ✅ تا وقتی slug کانال اصلی عوض نشود سالم میماند؛ اما محصولات کانال جدید هرگز در views نمیآیند |

⚠️ توجه: views با `IF NOT EXISTS` ساخته میشوند؛ تغییر در `view-ddl.ts` بهتنهایی کافی نیست — طبق runbook باید **قبل از دیپلوی هر دو MV را DROP** کرد تا بازسازی شوند (`docs`/مموری «Deploy runbook for new views»).

---

## ۲. متد شیپینگ — تاریخچهی یک mock

### ۲.۱ فلوی فعال (unified) — چه چیزی به Saleor میرود و چه چیزی نمیرود

آنچه در callback پرداخت (`payment.routes.ts:327-475` و `reconciliation.service.ts`) **واقعاً روی Saleor checkout اجرا میشود:**

| گام | تابع Custom API | Mutation سیلور | وضعیت |
|---|---|---|---|
| ساخت checkout | `createCheckoutWithLines` | `checkoutCreate` (با channel) | ✅ |
| ایمیل | `updateCartEmail` (`cart-email.service.js:12`) | `checkoutEmailUpdate` | ✅ |
| آدرس (billing + shipping) | `updateCartAddresses` (`cart-address.service.js:16`) | `checkoutBillingAddressUpdate` + `checkoutShippingAddressUpdate` | ✅ — آدرس **واقعی** از متادیتا، نه Tehran هاردکد (از 2026-07-22 اصلاح شد) |
| اتصال مشتری | `ensureSaleorCustomer` + `attachCustomerToCheckout` | `checkoutCustomerAttach` | ✅ — کاربر/مشتری ثبت میشود |
| تزریق پرداخت | inline | `transactionCreate` | ✅ (توکن `SALEOR_PAYMENT_APP_TOKEN`) |
| نهاییسازی | inline | `checkoutComplete` (ریتری ×۳) | ✅ — فقط وقتی shipping لازم نباشد |
| **انتخاب متد شیپینگ** | **هیچجا صدا زده نمیشود** | `checkoutDeliveryMethodUpdate` | ❌ **هرگز** — فقط در فلوی legacy وجود دارد |

پس مشاهدهی «آدرس و کاربر و همهچیز در پنل Saleor ثبت میشد» **کاملاً درست** است — اینها توسط همان گامهای بالا سینک میشوند.

**اما انتخاب متد شیپینگ هرگز به Saleor نمیرسد:**
- `cartUnified.controller.ts:59-62` — پاسخ `GET /api/cart` لیست **mock هاردکد** برمیگرداند (`standard` Standard Shipping $0 / `express` Express Shipping $15)؛ از GraphQL سیلور خوانده نمیشود.
- `:428-442` — `setDeliveryMethod` با همان map هاردکد validate میکند و فقط در `carts.metadata` ذخیره میشود.
- فرانت (`CheckoutClient.tsx:269-294`) همین لیست را نمایش میدهد؛ هزینهی ارسال فقط به `orders` لوکال و نمایش UI میرسد، نه به سفارش Saleor.

### ۲.۲ فلوی قدیمی (legacy) — مسیر واقعی، ولی بایپاس شده

- `cart.controller.js:200-215` + `cart-delivery.service.js:13-39` → `checkoutDeliveryMethodUpdate` با id واقعی سیلور
- `cart-service/queries.js:69-76` — `GET_CART_QUERY` واقعاً `availableShippingMethods` را از GraphQL میخواند
- هر دو فلوی یک route ثبت میکنند (`POST /cart/delivery-method`)؛ فرانت به فلوی unified میخورد. **دو پیادهسازی موازی و ناهماهنگ.**

### ۲.۳ چرا این محصول mock شد؟ (دلایل از مموری و جریان کار)

مرور مموری نشان میدهد این **حالت میانیِ یک مهاجرت برنامهریزیشده** است، نه محصول نهایی:

1. **قانون کاربر: «هیچوقت mock وقتی دادهی واقعی هست» (2026-07-16)** — دقیقاً همینmock نقضش کرده و در مموری بهعنوان finding ثبت شده: «unified cart flow MOCKS shipping methods… violates the project rule “never show mock/placeholder data when real data exists”».
2. **طرح ۳-پلن ارسال ایرانی (2026-08-08، تصمیم مکتوب)**: کاربر ۳ پلن تأیید کرده — (۱) حضوری (رایگان/آفلاین)، (۲) فوری درونشهری با پسکرایه (مثلاً Tapin)، (۳) امادست (aggregator برای پست/تیپاکس). طرح: ساخت `services/delivery/` با interface مشترک `quote()/createShipment()/track()/cancel()` و جدول `delivery_methods` که **جایگزین همین map هاردکد** خواهد شد (`cartUnified.controller.ts`).
3. **قانون حسابداری COD (2016-08-08، تصمیم مکتوب)**: برای پلنهای پسکرایه، هزینهی ارسال **نباید** وارد مبلغ زرینپال یا `orders.total_amount` شود — فقط در متادیتا + بارنامه. وگرنه reconciliation پنجدقیقهای میشکند. COD از `cod.gateway.ts` عبور میکند ولی به فیلد مجزای «پول نقد در محل» نیاز دارد.
4. **«قیمت قفلشدنی نیست» (2026-08-08)**: نقلقول هر دو ارائهدهنده (امادست/تاپین) تخمینی است؛ قیمت قطعی در لحظهی ساخت بارنامه از کیف پول کسر میشود → طراحی: ذخیره `quotedCost` و جبران دلتا توسط cron reconciliation.
5. **ورژنهای سیلور ۳-پلن**: Tapin فقط پست ملی (چرخه کامل، نقلقول بدون توکن)، امادست چندکوریر ولی plugin فقط نقلقول. انتخاب استراتژیک بین آنها برای پلن ۳ **هنوز باز است**.

### ۲.۴ ریسک واقعی (چرا تستها آن را نشان ندادند)

- **شرط شکست:** در Saleor، `checkoutComplete` فقط وقتی متد شیپینگ را الزامی میکند که حداقل یک خط checkout `is_shipping_required=True` باشد (`checkout/utils.py:1109` → `any(line.product_type.is_shipping_required)`؛ `checkout_cleaner.py:35-44` → خطای «Shipping method is not set»).
- **دلیل موفقیت تستها:** تمام محصولات seed شده (از جمله «White Parrot Cushion»/variant 399) تایپ «Simple» (pk=22) با `is_shipping_required=False` دارند (تأیید با پایتون روی `populatedb_data.json`) → شرط فوق اجرا نمیشود → سفارش ساخته میشود.
- **نتیجه:** تا وقتی همهی محصولات واقعی شما هم non-shippable باشند، flow سالم میماند. به محض افزودن محصول با shipping-required (مثل تایپهای «Shoe»/«Juice» که در seed با `True` هستند)، سفارش Saleor ساخته **نمیشود** (فقط در جدول لوکال `orders` میماند تا ریسایکلیشن تلاش کند).
- **ریسک ثانویه:** حتی در حالت موفق، **هزینهی ارسال در سفارش Saleor صفر/غایب است** و زون شیپینگ seed شده فقط کشورهای غیر از IR (`US,CA,BR,AR,MX,UY,CL,PE,VE`) را پوشش میدهد در حالی که آدرسها `country:'IR'` ست میشوند (`payment.routes.ts:391`).

---

## ۳. درگاه پرداخت — ماژولار، عمداً جدا از Saleor

### ۳.۱ تصمیم ریشهای (2026-06، مموری)

کاربر: «که به هر نوع درگاه پرداختی بتونه متصل بشه به هر درگاه پرداختی!» — **ترجیح صریح کاربر**:
- **جایگزینی کامل پرداختهای Saleor**: تمام منطق پرداخت (انتخاب، تراکنش، verify، refund) در Custom API است؛ Saleor فقط وضعیت نهایی سفارش را از طریق `transactionCreate` + `checkoutComplete` دریافت میکند.
- **هر دو گیتوی ایرانی و بینالمللی همزمان**: Mock + ZarinPal + Stripe بهعنوان مرجع (Stripe هنوز ساخته نشده).
- **پیکربندی داینامیک در DB**: گیتویها از جدول `payment_gateways` و پنل ادمین مدیریت میشوند؛ افزودن گیتوی = ردیف DB، نه دیپلوی. (اما فعلاً رجیستری در کد فقط ۳ slug دارد: `gateway-registry.ts:15-22`.)

### ۳.۲ چرا `transactionCreate` بهجای `transactionInitialize`؟ (Strategy A)

منبع: `docs/PAYMENT-SYSTEM.md:298` + checkpoint ses_07b290 §10:

- `transactionInitialize` نیازمند webhook ارسالی از Payment App است؛ `transactionCreate` (با توکن App دارای `HANDLE_PAYMENTS`) **همین مسیر را دور میزند**.
- مزایای مکتوب: بدون تغییر تنظیمات کانال، بدون ریسک انقضای سفارش پرداختنشده، سفارشها **از قبلهایی وارد داشبورد سیلور میشوند**، دشبورد تمیز.
- نتیجهی عملی: در callback پرداخت، سفارش با `transactionCreate` و مبلغِ `saleorTotal` (از خود checkout سیلور، **نه از عدد کلاینت**) تزریق و سپس `checkoutComplete` با ریتری ×۳ اجرا میشود.

### ۳.۳ ایمیلهای سینتتیک برای مشتری Saleor

- **چرا؟** کاربر سه گزینه را رد کرد: ساخت کاربر با ایمیل+پسورد واقعی («اینترپرایس نیست»)، پرسیدن دوباره ایمیل در مرحله پرداخت («چرا دوباره ایمیل بگیرم»)، و پسوردهای رندم.
- راهحل: `user-{6char}@pixelstack.cloud` / `guest-{6char}@pixelstack.cloud` + فلگ `users.saleor_connected` (lazy-init). ایمیل/تلفن واقعی فقط در Custom API.
- (از این رو در `payment.routes.ts:367` fallback `guest@${DOMAIN}` وجود دارد.)

### ۳.۴ جلوگیری از تراکنشهای گمشده — `auto_verify` + ریسایکلیشن دولایه

منبع: checkpoint ses_065574ab6ffe8AlBpdtdq3UW89 + مموری 2026-07-26:

- کشف از **مستندات واقعی زرینپال** (کاربر اصرار کرد تستی/سندباکس خوانده نشود): `metadata.auto_verify=true` → بانک خودش verify میکند، حتی اگر callback گم شود.
- **لایه ۱:** `auto_verify: true` در هر تراکنش.
- **لایه ۲:** cron پنجدقیقهای در دو فاز — فاز ۱: verify تراکنشهای pending >2 دقیقه با API گیتوی؛ فاز ۲: تطبیق سفارشهای «پرداختشده ولی بدون سفارش سیلور» (بازسازی checkout سیلور + `checkoutComplete`).
- امنیت: kد callback کلاهبرداری نمیتواند کمکی کند، چون همیشه با API گیتوی verify میشود (آزمون QA #22 مستند شده)؛ callback ریپلای idempotent است.
- **نکته:** بارگذاری callback فقط در صورتی سفارش سیلور میسازد که `SALEOR_PAYMENT_APP_TOKEN` ست باشد؛ وگرنه فقط سفارش لوکال + همگامسازی توسط reconciliation.

### ۳.۵ هاردکدهای باقیمانده در سمت پرداخت

| مقدار | محل | ریسک |
|---|---|---|
| `'ZarinPal'` بهعنوان `name` تراکنش — حتی اگر گیتوی COD باشد | `payment.routes.ts:432`، `reconciliation.service.ts:170` | کم، برچسبگذاری |
| `country: 'IR'`، شهر پیشفرض `'Tehran'` | `payment.routes.ts:389-391`، `reconciliation.service.ts:116-118` | کم، فقط آدرس |
| ارز fallback `'USD'` (از کانال میآید) | `payment.routes.ts:426`، `reconciliation.service.ts:165` | خاموش وقتی کانال USD |
| ارز سفارش `'IRR'` از سمت فرانت | `web/.../CheckoutClient.tsx:672` | با کانال USD تناقض ندارد ولی لیترال است |
| URLهای زارینپال (sandbox/prod) | `zarinpal.gateway.ts:40-47` (بهصورت config-driven) | طبیعی (ثابت گیتوی) |
| کانال `'default-channel'` در ساخت checkout پرداخت | `payment.routes.ts:350`، `reconciliation.service.ts:87` | **بالا** — به §۱ برمیگردد |

---

## ۴. چند فروشنده (هدف نهایی کاربر) — چرا «شدنی» است

مطابق تحلیل انجامشده (ثبت در مموری بهعنوان تصمیم معماری 2026-08-10):

- **نگاشت**: فروشنده = یک Saleor channel. یک محصول روی N کانال با قیمت per-channel (`product_productvariantchannellisting` — همان جدولی که views فعلی JOIN میکنند) و انبار per-warehouse. فرانت از قبل `channelSlug` را رد میکند (`product.api.service.ts:214`، `ProductDetailClient.tsx`).
- **۴ تغییر لازم**: (۱) views حساس به کانال شوند، (۲) checkout اسپلیت (checkout سیلور تککاناله است → به تعداد کانالها)، (۳) کالای سبد per-line کانال داشته باشد، (۴) UI بایباکس سلکتور فروشنده.
- **گزینه میانی**: فقط بایباکس سوییچ فروشنده، پیش از اسپلیت کامل checkout.

---

## ۵. منابع و مستندات مرتبط

| سند | محتوا |
|---|---|
| `docs/PAYMENT-SYSTEM.md` | معماری پرداخت، فلو، کلیدهای تصمیم (§Key Decisions) |
| `docs/saleor-payment-app-setup.md` | ستاپ Payment App سیلور (`HANDLE_PAYMENTS` + `HANDLE_CHECKOUTS`) |
| `docs/PAYMENT-SECURITY-AUDIT.md` | ممیزی امنیتی پرداخت (clamp، idempotency، callback replay) |
| `docs/PRE-DEPLOYMENT-CHECKLIST.md` | رقابتها/قفلها (`FOR UPDATE`، callback TOCTOU) |
| `pixelstack-launch-checklist.md` | ۴۳ آیتم ثابتشده (وبهوک مستقل از زرینپال و…) |
| `README.md` (بخش Saleor Payment App) | خلاصهی نحوه کار پرداخت |

**مموری (checkpoints):** ses_07b290 (Strategy A، ایمیل سینتتیک)، ses_02215d (شیپینگ ۳-پلن، قانون COD)، ses_065574 (auto_verify، URLهای زارینپال)، ses_133c87385 (معماری ماژولار گیتوی)، ses_01dbadf (caveat چندکاناله).

---

## ۶. ریسکهای باز / کارهای معلق (action items)

1. **کانال**: تصمیم بر روی پارامتریزهسازی `default-channel` در `view-ddl.ts` + حذف لیترالهای محل فراخوانی — باز (پیشنهاد 2026-08-09، همچنان معلق).
2. **شیپینگ**: جدول `delivery_methods` + لایهی adapter هنوز ساخته نشده؛ mock فعلی باید برود. انتخاب Tapin vs Amadest برای پلن ۳ باز است. **فرضیه تأییدشده از روی سورس Saleor:** `checkoutComplete` بدون متد شیپینگ فقط برای خطوط non-shippable موفق است؛ برای محصولات shipping-required خطای «Shipping method is not set» میدهد — قبل از افزودن محصولات ارسالشونده باید یا `checkoutDeliveryMethodUpdate` در فلوی callback اضافه شود یا زون شیپینگ IR + انتخاب خودکار متد پیاده شود.
3. **گیتوی**: اداپتر Stripe هنوز ساخته نشده (طبق طراحی باید باشد).
4. **مولتیمارکت**: ۴ تغییر فوق هنوز شروع نشدهاند (فقط بررسی انجام شد).
5. **لیترالهای جزئی**: `'IRR'` در فرانت، `'ZarinPal'` بهعنوان name تراکنش، آدرس `'IR'`/`'Tehran'`.

---

_ساختهشده با بررسی استاتیک کد (file:line در متن گزارش) + استخراج از مموریهای جلسات (checkpoints) و مستندات `docs/`._