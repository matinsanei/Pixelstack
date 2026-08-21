# گزارش جامع ممیزی — سیستم سبد خرید، چک‌اوت، دلیوری و پرداخت (زرین‌پال)

> **هدف سند:** تحلیل داستانی و فنی از انتهای مسیر خرید در PixelStack Enterprise — از لحظه‌ای که کاربر کالا را به سبد اضافه می‌کند تا لحظه‌ای که پول در زرین‌پال کشیده می‌شود، چک‌اوت نهایی می‌شود و بین سیستم‌ها reconcile می‌گردد.
> **مخاطب:** تیم بک‌اند / دوآپس / تست‌کننده بیزینس.
> **رویکرد:** هر ادعای امنیتی/همزمانی (concurrency) با مسیر فایل و شماره خط و تکه‌کد مستند شده است.
> **وضعیت اجرا:** صرفاً ممیزی و گزارش؛ هیچ تغییر کدی اعمال نشده است.

> **🟢 به‌روزرسانی (پس از اعمال فیکس‌ها):** تمام یافته‌های بحرانی (باگ‌های #۱، #۲، #۳، TOCTOU، چک تطبیق مبلغ، OTP سروری) توسط تیم بک‌اند **رفع و در سورس تأیید شدند**. جزئیات در بخش **۱۵** آمده است. در هر بخشِ زیر، در کنار عنوانِ باگِ حل‌شده یک نشانهٔ 🟢 [حل شد] گذاشته شده است.

---

## ۱. داستان یک سفارش (نقشه راه کلی)

تصور کنید کاربری به نام «رضا» وارد سایت می‌شود. او مهمان است، پس سرور برایش یک کوکی `guestSessionId` صادر می‌کند (UUID نسخه ۴، تصادفی ۱۲۸ بیت). رضا دو تا کالا به سبد اضافه می‌کند. سبد در یک جدول PostgreSQL به نام `carts` ذخیره می‌شود — نه در Saleor، نه در Redis، بلکه یک ستون **JSONB** به نام `items`.

بعد رضا لاگین می‌کند. سبد مهمانش باید با سبد کاربری ادغام شود. او به صفحه چک‌اوت می‌رود: چهار مرحلهٔ **آدرس → احراز شماره تلفن (OTP) → انتخاب روش ارسال → پرداخت**. در آخر، یا «پرداخت در محل» (COD) انتخاب می‌کند یا درگاه زرین‌پال. اگر زرین‌پال باشد، سرور یک `authority` می‌گیرد، کاربر را به درگاه می‌فرستد، زرین‌پال او را با کد وضعیت برمی‌گرداند (`callback`)، سرور مبلغ را `verify` می‌کند و سفارش را «پرداخت‌شده» علامت می‌زند.

این داستان ساده در عمل سه لایهٔ پیچیده دارد که هر کدام نقطه‌ضعف‌هایی دارند: **لاک کردن سبد**، **اعتبارسنجی مراحل**، و **ایده‌پوتنسی (idempotency) پرداخت**. در ادامه تک‌تک را باز می‌کنیم.

---

## ۲. سبد خرید (Cart) — کجا و چطور ذخیره می‌شود

جدول `carts` در `platform/apps/api/src/db/schema.ts:567-586` تعریف شده است:

```ts
export const carts = pgTable("carts", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").unique().references(() => users.id, { onDelete: "cascade" }),
  guestId: varchar("guest_id", { length: 36 }).unique(),
  items: jsonb("items").default([]).notNull(),   // [{ variantId, quantity, price, addedAt }]
  metadata: jsonb("metadata").default({}),        // { email, shippingAddress, deliveryMethod }
  lastActivity: timestamp("last_activity").defaultNow(),
  ...
});
```

نکات کلیدی:
- **یک ردیف برای هر مالک**: `userId` منحصربه‌فرد است (یک کاربر = یک سبد) و `guestId` هم منحصربه‌فرد (یک مهمان = یک سبد).
- **`items` یک آرایه JSONB است**، نه جدول جداگانه برای هر خط سبد. یعنی هر بار تغییر تعداد، کل آرایه خوانده می‌شود، در حافظهٔ جاوااسکریپت تغییر می‌کند، و کل آرایه دوباره نوشته می‌شود (read-modify-write کل‌ستون).
- نوشته‌ها از طریق پول **write** (`db`) انجام می‌شوند که روی PgBouncer در حالت **transaction** تنظیم شده است (`config/drizzle.ts`). طبق قانون صریح `CLAUDE.md`: *«FOR UPDATE فقط داخل `db.transaction()` کار می‌کند؛ هرگز قفل‌سپس‌نوشتن را روی اتصال‌های جداگانه پخش نکن.»*

### ۲.۱ دو پیاده‌سازی موازی (یکی مرده)

در کد دو مسیر سبد خرید وجود دارد:
- **فعال (live):** `services/cartLocal.service.ts` + `api/cartUnified.controller.ts` + `api/cartUnified.routes.ts`. این مسیر واقعی است (در `app.ts:41` مانت شده).
- **legacy/مرده:** `api/cart.controller.js`, `api/cart.routes.js`, `services/cart-service/*.js` (سبد را در Saleor GraphQL نگه می‌داشتند). با grep تأیید شد که **هیچ‌جا ایمپورت نشده‌اند** — کد مرده. همچنین `api/cartLocal.routes.js` هم رفرنس ندارد.

> ⚠️ **نکته برای تیم:** وجود کد مرده در مسیر چک‌اوت خطرناک است؛ هر بازسازیِ اشتباهِ روتینگ ممکن است ترافیک را به کد Saleor-based منتقل کند. پاکسازی پیشنهاد می‌شود.

---

## ۳. باگ بحرانی اول — لاک سبد خرید خارج از تراکنش (FOR UPDATE بی‌اثر) 🟢 [حل شد — بخش ۱۵.۱]

این مهم‌ترین باگ همزمانی در کل سیستم است.

در `services/cartLocal.service.ts:24-42`، تابع `getOrCreateCart(owner, lock=true)`:

```ts
export async function getOrCreateCart(owner: CartOwner, lock = false) {
  const query = db.select().from(carts).where(ownerClause(owner)).limit(1);
  const [cart] = lock
    ? ((await db
        .execute(
          sql`SELECT * FROM carts WHERE ... = ${owner.id} LIMIT 1 FOR UPDATE`,
        )
        .then((r) => r.rows)) as any[])
    : [await query.then((r) => r[0])];

  if (cart) {
    if (lock) {
      await db
        .update(carts)
        .set({ lastActivity: new Date() })   // ← دستور UPDATE جداگانه، autocommit
        .where(eq(carts.id, cart.id));
    }
    return cart;
  }
  ...
}
```

**چرا می‌شکند؟** دستور `SELECT ... FOR UPDATE` (خط ۲۹) و دستور `UPDATE` (خط ۳۶) **دو فراخوانی جداگانه**اند که **هیچ‌کدام داخل `db.transaction()` نیستند**. در حالت PgBouncer transaction، هر دستور خودش یک تراکنش autocommit است. پس قفل ردیف بلافاصله بعد از بازگشت `SELECT` آزاد می‌شود و **هیچ محافظتی روی `UPDATE` بعدی (و روی هیچ‌کدام از تغییرات سبد) نمی‌کند**. این دقیقاً نقض قانون `CLAUDE.md` است.

تمام تابع‌های نوشتن سبد از همین الگوی **شکسته** پیروی می‌کنند:
- `addItem` — `cartLocal.service.ts:152-188`
- `updateItemQuantity` — `:201-227`
- `removeItem` — `:270-282`
- `clearCart` — `:289-293`
- `removeCartVariantIds` — `:309-318`

### ۳.۱ نژاد «lost update» (از دست رفتن آپدیت موازی)

چون قفل بی‌اثر است و کل آرایهٔ `items` به صورت read-modify-write بازنویسی می‌شود، دو درخواست هم‌زمان می‌توانند یکدیگر را رونویسی کنند:

```
T1: getOrCreateCart(lock) → می‌خواند items:[{A:1}]  (قفل آزاد شد)
T2: getOrCreateCart(lock) → می‌خواند items:[{A:1}]  (قفل آزاد شد)
T1: items را [{A:2}] می‌نویسد
T2: items را [{A:2}] می‌نویسد   ← افزایش T1 از دست رفت. انتظار: {A:3}
```

همین الگو روی `updateItemQuantity` و `removeItem` هم صادق است: یک حذف هم‌زمان با افزایش تعداد می‌تواند یک خط حذف‌شده را «زنده» کند. همچنین چک محدودیت تعداد (per-variant quantity limit) در `:164-168` و `:213-218` روی یک snapshot **قبل‌از‌قفل** انجام می‌شود، پس با دو درخواست موازی هر دو رد می‌شوند و محدودیت دور زده می‌شود.

| # | خرابی | مکان | ریشه |
|---|-------|------|------|
| A | lost add/update/remove با دابل‌کلیک | `cartLocal.service.ts:152,201,270,289,309` | FOR UPDATE قبل از UPDATE آزاد می‌شود |
| B | دور زدن محدودیت تعداد | `:164-168`, `:213-218` | چک روی snapshot پیش‌قفل |
| C | ترکیب سبد در حالی که add موازی در جریان است، سریال‌نشده | `mergeGuestCartToUser :456` در برابر `addItem :152` | قفلِ add شکسته است |

**شدت: بحرانی.** یک کاربر که دکمهٔ «افزودن» را دوبار سریع می‌زند یا در موبایل دکمهٔ `+` را نگه می‌دارد، می‌تواند کالا را بی‌صدا از دست بدهد یا از سقف تعداد عبور کند.

### ۳.۲ استثنای درست: ادغام سبد مهمان→کاربر

برخلاف بالا، `mergeGuestCartToUser` (`cartLocal.service.ts:456-510`) **درست** پیاده‌سازی شده است:

```ts
return await db.transaction(async (tx) => {
  const guestCartResult = await tx.execute(sql`SELECT * FROM carts WHERE guest_id = ${guestId} LIMIT 1 FOR UPDATE`);
  const userCartResult  = await tx.execute(sql`SELECT * FROM carts WHERE user_id = ${userId} LIMIT 1 FOR UPDATE`);
  // ادغام در جاوااسکریپت + UPDATE/INSERT/DELETE همه درون یک tx
});
```

هر دو ردیف قفل می‌شوند و عملیات درون یک تراکنش سریال می‌شود. فراخوان در `cartUnified.controller.ts:351-382` (`migrateGuestCart`) کوکی `guestSessionId` را هم پاک می‌کند.

**شکاف باقی‌مانده:** اگر در حین ادغام، کاربر در تب دیگر در حال `addItem` باشد، چون قفلِ add شکسته است، سریال‌سازی نمی‌شود → آیتم اضافه‌شده ممکن است با `UPDATE`ِ ادغام رونویسی شود.

---

## ۴. پروکسی وب → API: آیا خودش مشکل‌زاست؟

تمام مسیرهای `platform/apps/web/src/app/api/cart/*` عبوریِ (pass-through) ساده هستند: `fetch` به `${API_BASE_URL}/api/cart...` با فوروارد کردن هدرهای `Cookie`/`Authorization` (`_helpers.ts`). کشه‌ای اضافه، دوباره‌فراخوانی (double-fetch) یا دستکاری سبد در سمت سرور پروکسی وجود ندارد. پس خود پروکسی نقطه ضعف همزمانی جدیدی معرفی نمی‌کند (استیت سبد در حافظهٔ کلاینت خارج از این مرز است).

---

## ۵. چک‌اوت ۴ مرحله‌ای — وضعیت فقط در سمت کلاینت، بدون اعتبارسنجی سرور

فرانت‌اند (`CheckoutClient.tsx`) چهار مرحله را با **state خالص ری‌اکت** پیش می‌برد: `currentStep`, `isAddressSubmitted`, `phoneVerifiedLocally` (خطوط ~۵۹۴-۶۰۸). هر مرحله فقط یک بلاک `metadata` از سبد را می‌نویسد:
- آدرس: `POST /api/cart/shipping-address` → `updateCartMetadata(cartId, { shippingAddress })` (`cartUnified.controller.ts:412-434`)
- دلیوری: `POST /api/cart/delivery-method` → `updateCartMetadata(cartId, { deliveryMethod })` (`:439-483`)
- متادیتا با یک ادغام اتمیک `||` (jsonb merge) نوشته می‌شود (`:100-104`) — خودِ این بخش ایمن است.

### ۵.۱ نهایی‌سازی، چیزی را دوباره چک نمی‌کند

مسیر COD: `checkout()` در `cartUnified.controller.ts:219-276` سبد را قفل می‌کند، snapshot می‌گیرد، `createCheckoutWithLines` صدا می‌زند، و سبد را خالی می‌کند. **هیچ اعتبارسنجی مجددی روی آدرس/تلفن/دلیوری ندارد.**

مسیر درگاه: `POST /api/payments/checkout` (`payment.routes.ts:96`) مقدارهای `shippingAddress` و `deliveryMethod` را از متادیتا می‌خواند و **به آن‌ها اعتماد می‌کند** (خط ۲۵۸، ۲۸۶). اگر خالی باشند، به مقادیر **ارسالی از کلاینت** برمی‌گردد (خط ۲۵۸) — یعنی مقادیرِ کلاینت‌محور بر متادیتای سرور ترجیح داده می‌شوند. یک درخواست مستقیم به API می‌تواند مراحل را دور بزند.

### ۵.۲ احراز تلفن (OTP) — فقط در کلاینت، کاملاً قابل دور زدن 🟢 [حل شد برای کاربر احرازهویت‌شده — بخش ۱۵.۳]

**هیچ endpoint سروری در جریان چک‌اوت/پرداخت، وضعیت تأیید شماره تلفن را چک نمی‌کند.**

- گیتِ کلاینت: `isPhoneVerificationRequired` (`CheckoutClient.tsx:690-698`) یک `useMemo` روی state ری‌اکت است. `isReadyForPayment` نیاز دارد `!isPhoneVerificationRequired` باشد (خط ~۸۷۷).
- اما `checkout()` و `/payments/checkout` **هرگز** فلگِ verified را نمی‌خوانند یا نمی‌طلبند. هر کسی با یک کوکی سشن معتبر می‌تواند چک‌اوت را از طریق API بدون طی کردن OTP نهایی کند.

آنچه `verify-otp` واقعاً انجام می‌دهد (`user.controller.js:610-674`): فقط فلگ `isVerified=true` را روی **اکانت** می‌گذارد (سراسری، نه چسبیده به سبد/چک‌اوت). یعنی «احراز» صرفاً مشورتی و سطح‌اکانتی است. همچنین `handleSendPhoneVerificationOtp` حتی در صورت شکست هم `200` برمی‌گرداند (`user.controller.js:599-603`) که مشکلات تحویل پیامک را می‌پوشاند.

> **نتیجه:** مرحلهٔ تلفن یک گیت UX است، نه کنترل امنیتی. برای تست‌کننده بیزینس: می‌توان با curl Straight به `/api/payments/checkout` سفارش را بدون OTP نهایی کرد.

---

## ۶. دلیوری / حمل‌ونقل — هیچ API خارجی پستی وجود ندارد

**یافتهٔ مهم:** در مسیر چک‌اوت، **هیچ ادغامی با اپراتور حمل‌ونقل خارجی (پست / Iran Post / باربری) وجود ندارد.** لیست روش‌های ارسال **در کد سخت‌کد (hardcoded)** شده است:

```ts
// cartUnified.controller.ts:80-83
availableShippingMethods: [
  { id: "standard", name: "Standard Shipping", price: { amount: 0 } },
  { id: "express",  name: "Express Shipping",  price: { amount: 15 } },
]
```

و `setDeliveryMethod` هم فقط علیه همین نقشهٔ سخت‌کد تطبیق می‌دهد (خطوط ۴۵۳-۴۷۲)؛ id ناشناخته می‌شود `price:{amount:0}`. قیمت‌ها لیترال هستند، نه از هیچ اپراتوری.

- تنها منبع واقعی حمل‌ونقل **Saleor** است (`shipping-bootstrapper.service.ts`، روش‌هایی مثل National Freight، Standard Postal، In-Person Pickup)، اما لیست استورفرانت آن را نادیده می‌گیرد.
- در مسیر پرداخت، فقط برای تطبیق کلمات کلیدی از `checkout.availableShippingMethods` Saleor استفاده می‌شود (`payment.routes.ts:285-305`)؛ باز هم داخلیِ Saleor، نه پست خارجی.

**پیامد برای resilience:** چون endpoint دلیوری (`/api/cart/delivery-method`) هیچ فراخوانی خارجی ندارد، نه نیازی به circuit breaker/timeout/retry هست و نه چیزی برای محافظت وجود دارد. تنها فراخوانی‌های واقعیِ بیرونی در مسیر پرداخت، GraphQL Saleor هستند که با `saleorGraphQLWithRetry` (۱۰ ثانیه timeout + ۳ بار تلاش + breaker) پوشش داده می‌شوند.

> 💡 اگر ادعای «اتصال به پست» در مستندات بیزینس وجود دارد، در این کد پیاده نشده است.

---

## ۷. درگاه پرداخت زرین‌پال — جریان کامل

فایل‌های مرجع: `services/payment/gateways/zarinpal.gateway.ts`, `services/payment/payment.service.ts`, `api/payment.routes.ts`.

### ۷.۱ درخواست (createTransaction)
زرین‌پال: `POST {base}/request.json` که `base` در تولید `https://payment.zarinpal.com/pg/v4/payment` است (`zarinpal.gateway.ts:282-401`). بدنه شامل `merchant_id`, `amount`, `currency`, `callback_url`, `description`, و `metadata.auto_verify: true` است (خط ۳۱۶-۳۳۷). با `code === 100` یک `authority` و `redirectUrl = ${startPay}/${authority}` برمی‌گردد (خط ۳۸۱-۴۰۰).

BFF (`payment.service.ts:50-139`):
```ts
const amount = Math.round(Number(order.total_amount));   // payment.service.ts:94
// INSERT payment_transactions (..., 'pending')
// gateway.adapter.createTransaction(...)
// UPDATE ... SET gateway_tx_id, redirect_url
```

### ۷.۲ callback / verify — TOCTOU و لاک 🟢 [حل شد — بخش ۱۵.۱]
`handleCallback` طراحی **سه‌فازه** دارد (`payment.service.ts:141-224`):

```ts
// فاز ۱ — قفل + claim (یک تراکنش، FOR UPDATE صحیح)
const txData = await db.transaction(async (tx) => {
  const txResult = await tx.execute(sql`
    SELECT t.id, t.order_id, t.gateway_tx_id, t.status
    FROM payment_transactions t WHERE t.id = ${txId} FOR UPDATE`);
  if (row.status === 'success' || row.status === 'failed')
    return { alreadyProcessed: true, ... };
  await tx.execute(sql`UPDATE payment_transactions SET status='processing' WHERE id=${txId}`);
  return { alreadyProcessed: false, ... };
});
// فاز ۲ — verify خارج از تراکنش (خط ۱۷۸-۱۸۹)
// فاز ۳ — نهایی‌سازی (تراکنش جداگانه، خط ۱۹۲-۲۱۹)
```

**شکاف TOCTOU واقعی:** قفل ردیف در انتهای فاز ۱ آزاد می‌شود. بین فاز ۱ و فاز ۳ **هیچ قفلی نیست**. یک بازپخش (replay) هم‌زمان که در حالی‌که فراخوان اول در فاز ۲/۳ است وارد فاز ۱ می‌شود، وضعیت را `'processing'` می‌بیند (نه success/failed) → `alreadyProcessed=false` → **هر دو verify را اجرا می‌کنند**. چون verify زرین‌پال ایده‌پوتنت است (`code === 101`)، پول دوبار کشیده نمی‌شود، اما سفارش دو بار نهایی می‌شود و پنجره‌ای وجود دارد که replay رد نمی‌شود. اصلاح درست: یک `FOR UPDATE` واحد که verify+finalize را دربربگیرد.

**یکپارچگی callback:** تابع `verifyHmac` (`payment.utils.ts:41`) وجود دارد اما **هرگز در مسیر callback صدا زده نمی‌شود**. محافظت فقط این است که `verifyTransaction` یک `authority` محلیِ مطابق می‌خواهد (`zarinpal.gateway.ts:465-472`) و همیشه با خود زرین‌پال دوباره verify می‌کند (مقدار `Status=NOK` را نادیده می‌گیرد، خط ۴۴۵-۴۵۰). یک authority معتبر را نمی‌توان به موفقیت جعل کرد چون verify واقعی زرین‌پال مرجع است.

---

## ۸. ایده‌پوتنسی (Idempotency) و دابل‌کلیک

دو مکانیزم وجود دارد، هر دو ناقص:

### ۸.۱ `clientReferenceId` (تولید شده در کلاینت)
- کلاینت آن را **یک بار در mount** می‌سازد و دوباره استفاده می‌کند (`CheckoutClient.tsx:613-688`)، و در درخواست پرداخت می‌فرستد (خط ۸۲۷، ۸۴۲).
- سرور: `payment.routes.ts:325-349` اگر `client_reference_id` تکراری باشد، سفارش موجود را برمی‌گرداند. **اما** چک (خط ۳۲۶) و `INSERT` (خط ۳۵۲) **اتمیک نیستند** → در یک مسابقه، دو تا submit هم‌زمان هر دو چک را رد می‌کنند، دومی به نقض unique می‌خورد (`schema.ts:323` ستون UNIQUE) → خطای ۵۰۰ به جای پاسخ ایده‌پوتنت.
- این فقط در مسیر درگاه فرستاده می‌شود. مسیر COD **هیچ clientRefId ندارد، هیچ سفارشی نمی‌سازد، هیچ dedupe ندارد.**

### ۸.۲ اثر انگشت dedupe («Guard 1») — `payment.routes.ts:170-210`
```ts
const fingerprint = enrichedItems.map(it=>`${it.variantId}:${it.quantity||1}`).sort().join('|');
// WHERE payment_status='unpaid' AND metadata->>'cart_fingerprint'=${fingerprint}
//       AND created_at > now() - interval '30 minutes' ${ownerScope}
```
این گیتِ واقعی است، اما:
- `SELECT` (خط ۱۷۶) و `INSERT` (خط ۳۵۲) **دور یک قفل نیستند** → دو کلیک هم‌زمان هر دو رد می‌شوند → **دو سفارش، دو intent زرین‌پال**.
- محدودهٔ مهمان فقط fingerprint است (بدون user_id)؛ دو مهمان با سبد یکسان در ۳۰ دقیقه dedupe مشترک دارند (ریسک کم).
- رفرش وسط پرداخت: `clientRefIdRef` فقط در حافظه است؛ رفرش صفحه id جدید تولید می‌کند (خط ۶۸۳-۶۸۸) → ایده‌پوتنسی از دست می‌رود و فقط به fingerprint تکیه می‌کند. سبد در شکستِ درگاه هرگز خالی نمی‌شود، پس re-checkout در ۳۰ دقیقه سفارش را reuse می‌کند (قابل‌قبول)، اما هر تغییر تعداد از آن فرار می‌کند.

### ۸.۳ لاکِ درگاه در payment.routes — بی‌اثر (باگ بحرانی دوم) 🟢 [حل شد — بخش ۱۵.۱]
`payment.routes.ts:141-145`:
```ts
const lockResult = await db.execute(sql`
  SELECT id FROM carts
  WHERE ${sql.identifier(owner.type === 'user' ? 'user_id' : 'guest_id')} = ${ownerVal}
  LIMIT 1 FOR UPDATE
`);
```
این یک `db.execute` **خام خارج از `db.transaction()`** است. طبق قانون PgBouncer transaction، اتصال autocommit قفل را بلافاصله آزاد می‌کند. پس قفل هیچ‌کدام از فراخوانی‌های بعدی (ایجاد سفارش، Saleor) را محافظت نمی‌کند. کامنت «Lock cart row to prevent concurrent checkout» گمراه‌کننده است. همچنین سبد در این مسیر **هرگز خالی نمی‌شود**، پس همان سبد قابلِ resubmit است.

---

## ۹. Rate Limiting — خودِ لیمیتر اتمیک است، ولی پوشش ناقص

فایل: `middleware/rate-limiter.middleware.ts`.
- **الگوریتم: پنجره لغزنده (sliding window) با sorted-set ردیس.** یک `redisClient.eval(...)` Lua اسکریپت اتمیک: `ZREMRANGEBYSCORE` → `ZCARD` → شرطی `ZADD` + `EXPIRE` (خط ۸۰-۹۵). کل چک‌اینکریمِنت یک `EVAL` است → اتمیک، بدون TOCTOU. ادعای `CLAUDE.md` درست است.
- **اما fails open:** هر خطای ردیس → `next()` (اجازه) (خط ۹۷-۹۹، ۱۱۵-۱۱۸). یعنی قطع ردیس = غیرفعال شدن محدودیت.
- **محل اعمال:**
  - عمومی: ۵۰۰ درخواست / ۱۵ دقیقه (`app.ts:211`) — مسیرهای ادمین و مرور را رد می‌کند.
  - OTP: ۵ کد/ساعت به‌ازای IP، ۳ کد/ساعت به‌ازای مقصد (`rate-limiter.middleware.ts:193-218`).
  - **پرداخت:** `POST /payments/checkout` → ۱۰ / ۱۵ دقیقه به‌ازای کاربر/مهمان/IP (`paymentCheckoutRateLimit`). callbackها → ۵۰ / ۱۵ دقیقه به‌ازای IP. همچنین `POST /cart/checkout` و `/cart/guest-checkout` همین لیمیتر را دارند.

### ۹.۱ شکاف‌ها
1. **لیمیترهای درون‌فرآیندی (in-memory) بین ۲ ورکر پخش نمی‌شوند.** ماژول‌های addresses/tickets/wallet از `express-rate-limit` با store پیش‌فرض استفاده می‌کنند (هر ورکر سطل جدا) → حدِ مؤثر ~۲× مقدار تنظیم‌شده.
2. **سرویس `otp-cooldown.service.ts` کد مرده است** — هیچ‌جا ایمپورت نشده. پس backoff نماییِ تبلیغ‌شده در عملاعمال نمی‌شود؛ فقط لیمیترها حجم را کنترل می‌کنند.
3. **کد لیمیتِ اضافه/مرده:** `middlewares/rateLimit.middleware.ts` (`strictLimiter`, `codeRequestLimiter`)، و `middleware/cache.middleware.ts:247` هرگز استفاده نشده‌اند.
4. **افزودن به سبد لیمیت اختصاصی ندارد** (`POST /cart/items` فقط under لیمیت عمومی ۵۰۰/۱۵دقیقه است) → انفجار درخواستِ add/update فقط با سقف کلی محدود می‌شود.

### ۹.۲ Circuit Breaker
کلاس `CircuitBreaker` در `services/circuit-breaker.service.ts` (درون‌فرآیندی، به‌ازای هر ورکر). تنظیمات واقعی با ادعای `CLAUDE.md` («۵ شکست → ۶۰ ثانیه باز») **تفاوت دارد**: payment breaker = ۳ شکست / ۲۰ ثانیه باز / ۳۰ ثانیه reset (`circuit-breaker.service.ts:273-282`). نکته: چون per-worker است، با ۲ ورکر آستانهٔ موثر ~۲× است و breaker باز روی ورکر A هنوز اجازه می‌دهد ورکر B دوباره امتحان کند (عدم اشتراک‌گذاری در ردیس).

---

## ۱۰. ریکانسیلی‌یشن (Reconciliation) و Rollback

### ۱۰.۱ ریکانسیلی‌یشن (cron هر ۵ دقیقه + dead-letter) 🟢 [حل شد — بخش ۱۵.۳]
`startReconciliationCron` (`reconciliation.service.ts:310-415`) هر ۵ دقیقه با قفل ردیسی `SET reconciliation:running NX EX 300` اجرا می‌شود (فقط یک ورکر).
- **Pass 1 — sweep تراکنش‌های unverified زرین‌پال** (خط ۳۲۲-۳۸۱): برای هر `authority` با وضعیت محلی `pending`، `verifyTransaction` را صدا می‌زند؛ موفقیت → `status='success'`, `orders.payment_status='paid'`.
- **Pass 2 — سفارش‌های گیر‌افتاده** (`findStuckOrders`, خط ۲۳-۵۵): سفارش‌های `paid` ولی بدون `saleor_order_id` معتبر در ۲۴ ساعت → `reconcileOrder` چک‌اوت Saleor را بازسازی می‌کند.
- **dead-letter:** `retry_count`, `MAX_RETRY_ATTEMPTS=5`؛ در تجاوز `moveToDeadLetter` به جدول `failed_reconciliations` (`ON CONFLICT DO UPDATE`). داشبورد در `reconciliation.routes.ts`.

**شکاف جدی (بحرانی سوم):** Pass 1 فقط تراکنش‌های `status='pending'` را sweep می‌کند. اگر `verifyTransaction` ما پرتاب کند (مثلاً breaker باز باشد)، تراکنش را `status='failed'` می‌گذارد (`payment.service.ts:187`) **در حالی که زرین‌پال پول را auto-verify کرده** (`auto_verify:true`). حالا سفارش `unpaid` + تراکنش `failed` است:
- Pass 1 نادیده‌اش می‌گیرد (`status != 'pending'`)
- Pass 2 نادیده‌اش می‌گیرد (`payment_status != 'paid'`)
→ **پول گرفته شده، سفارش غیرقابل‌ریکانسیل.** هیچ‌کدام بازیابی‌اش نمی‌کنند.

### ۱۰.۲ Rollback
- **شکستِ initiate چک‌اوت** → حذف سفارش + حذف چک‌اوت Saleor (`payment.routes.ts:423-441`) درون یک `db.transaction`.
- **شکستِ verify** → تراکنش `status='failed'`؛ سفارش `unpaid` می‌ماند. سبد خالی **نمی‌شود** (کاربر می‌تواند تلاش مجدد کند). پولی برداشت نشده، پس نیازی به بازگشت نیست.
- **پول گرفته شد اما نهایی‌سازی Saleor شکست خورد** → وضعیت `paid_but_saleor_failed`؛ برای کاربران احراز‌هویت‌شده مبلغ به کیف‌پول **auto-credit** می‌شود (برگشت وجه اتوماتیک به کیف‌پول، نه به کارت).
- **Refund** → `refundPayment` قفل ردیف را `FOR UPDATE` می‌گیرد، سپس زرین‌پال `reverse.json` اگر زیر ۳۰ دقیقه باشد (`REVERSE_WINDOW_MS`)، وگرنه نیاز به بازپرداخت دستی در پنل.

### ۱۰.۳ Timeout / Retry روی زرین‌پال
- **Timeout:** `zpPost` از `AbortController` با ۱۵s (request/verify), ۱۰s (reverse/inquiry) استفاده می‌کند (`zarinpal.gateway.ts:172-177`).
- **Circuit breaker:** همه فراخوانی‌ها با `paymentCircuitBreaker` (۳/۲۰s/۳۰s) پوشش دارند.
- **Retry: هیچ.** برخلاف Saleor، آداپتور زرین‌پال هیچ تلاش مجددی ندارد — یک خطای شبکهٔ گذرا verify را شکست می‌دهد. این دقیقاً تریگرِ سوراخِ غیرقابل‌ریکانسیلِ بخش ۱۰.۱ است.

---

## ۱۱. خطر مبلغ ریال/تومان و چکِ بی‌اثرِ تطبیق مبلغ 🟢 [چک تطبیق: حل شد — بخش ۱۵.۲] / 🔴 [ریال/تومان: نیاز به تست دستی — بخش ۱۵.۳]

دو نکتهٔ حساس پولی:

1. **چک تطبیق مبلغ = no-op.** در `payment.service.ts:204`:
   ```ts
   const gatewayAmount = verifyResult.amount || dbAmount;
   if (Math.abs(gatewayAmount - dbAmount) > 0.01) { ... failed ... }
   ```
   اما آداپتور زرین‌پال مقدار `amount` را برابر مقدار دیتابیس برمی‌گرداند (`zarinpal.gateway.ts` بخش verify). پس `gatewayAmount === dbAmount` همیشه → شرط هیچ‌وقت فعال نمی‌شود. محافظت در برابر mismatch تنها در سمت زرین‌پال (`code=-50`) است.

2. **هازارد ریال/تومان.** در `zarinpal.gateway.ts:301` ارز به `IRR` (ریال) اجباری می‌شود مگر ورودی دقیقاً `'IRT'` باشد. مبلغ از `order.total_amount` (صحیح‌سازی‌شده در خط ۹۴) می‌آید. اگر کانال Saleor تومان باشد ولی رشته ارز `IRR` تگ بخورد، مبلغ ۱۰ برابر اشتباه → زرین‌پال `-50` → verify شکست **در حالی که پول auto-capture شده** → غیرقابل‌ریکانسیل (بخش ۱۰.۱). این یک **ریسک** است که با تست دستی کانال Saleor باید تثبیت شود.

---

## ۱۲. جدول نهایی — سیستم کجا می‌شکند

| سناریو | خرابی | مکان | شدت |
|--------|-------|------|------|
| دابل‌کلیک «پرداخت» (درگاه) | دو سفارش / دو intent زرین‌پال | dedupe SELECT (۱۷۶) و INSERT (۳۵۲) غیراتمیک؛ قفل ۱۴۱ بی‌اثر | 🔴 بالا |
| هم‌زمانی add/update/remove سبد | lost update | `cartLocal.service.ts:152,201,270` (FOR UPDATE خارج tx) | 🔴 بالا |
| دور زدن محدودیت تعداد سبد | چک روی snapshot پیش‌قفل | `:164-168,213-218` | 🟠 متوسط |
| بازپخش callback وسط verify | سفارش دو بار نهایی | فاز ۱ قفل قبل از فاز ۳ آزاد می‌شود (`payment.service.ts:151-219`) | 🟠 متوسط |
| پول گرفته‌شده ولی verify شکست (breaker باز) | سفارش unreconcilable | `reconciliation.service.ts` Pass1/Pass2 (۱۰.۱) | 🔴 بالا |
| شکست چک تطبیق مبلغ | no-op | `payment.service.ts:204` | 🟡 پایین-متوسط |
| ریسک ریال/تومان ۱۰× | verify -50 بعد از capture | `zarinpal.gateway.ts:301` + خط ۹۴ | 🟠 متوسط |
| دور زدن OTP | چک‌اوت بدون تایید تلفن | هیچ چک سروری نیست | 🟠 متوسط |
| COD دابل‌کلیک | چک‌اوت Saleor تکراری (بدون ردیف سفارش) | `cartUnified.controller.ts:230-262` (قفل قبل از side-effect آزاد می‌شود) | 🟡 پایین |
| رفرش وسط پرداخت | idempotency key جدید → از دست رفتن ایده‌پوتنسی | `CheckoutClient.tsx:613,683-688` (in-memory) | 🟡 پایین |
| لیمیترهای درون‌فرآیندی | حدِ موثر ۲× در ۲ ورکر | `express-rate-limit` در modules | 🟡 پایین |
| سرویس otp-cooldown | backoff اعمال نمی‌شود (مرده) | `otp-cooldown.service.ts` | 🟡 پایین |

---

## ۱۳. پیشنهادهای اصلاح (بدون اعمال — فقط جهت)

1. **لاک سبد را درست کنید.** تمام read-modify-write در `cartLocal.service.ts` (`addItem`, `updateItemQuantity`, `removeItem`, `clearCart`, `removeCartVariantIds`) را داخل `db.transaction(async (tx) => { const cart = await tx.execute(SELECT ... FOR UPDATE); ...; await tx.update(...) })` ببرید، دقیقاً مثل `mergeGuestCartToUser`. همچنین `getOrCreateCart` قفل‌خورده را به درون تراکنش منتقل کنید.
2. **قفل درگاه را در `payment.routes.ts:141` داخل `db.transaction()` ببرید** و سبد را پس از موفقیتِ verify خالی کنید (یا حداقل یک فلگ `checked_out` بزنید) تا resubmit ممکن نباشد.
3. **دو فاز verify+finalize را در یک `FOR UPDATE` تراکنش واحد** ترکیب کنید تا replay رد شود.
4. **چکِ ایده‌پوتنسی را اتمیک کنید:** یا unique constraint روی `cart_fingerprint`+owner بزنید، یا چک و INSERT را در یک تراکنشِ قفل‌دار ببرید؛ خطای unique را به بازگرداندن سفارش موجود تبدیل کنید (نه ۵۰۰).
5. **اعتبارسنجی سروریِ مراحل چک‌اوت:** `checkout()` و `/payments/checkout` باید وجود آدرس/دلیوری/تایید تلفن را سرور‑ساید الزامی کنند، نه فقط در کلاینت.
6. **ریسک ریال/تومان را با تست دستی کانال Saleor تثبیت کنید** و چک تطبیق مبلغ را واقعی کنید (مقدار برگشتی از gateway را با مقدار دیتابیس مقایسه کنید، نه برعکس).
7. **سوراخ unreconcilable (۱۰.۱)** را ببندید: در Pass 1 تراکنش‌های `failed` که `auto_verify` دارند را هم sweep کنید، یا وضعیت را به `pending_reverify` برگردانید.
8. **کد مرده را پاک کنید:** `cart.service.js`, `cart-service/*`, `cartLocal.routes.js`, `rateLimit.middleware.ts`-limiterها, `cache.middleware` limiter, و `otp-cooldown.service.ts` — یا wire کنید یا حذف.

---

## ۱۴. خلاصه یک‌خطی

سیستم در سطح «معماری درست» طراحی شده (تراکنش‌های صحیح در ادغام سبد، ریکانسیلی‌یشن، breaker روی Saleor). در ممیزی اولیه سه نقطهٔ بحرانی شناسایی شد: **(۱)** لاک سبد خارج از تراکنش → lost update، **(۲)** قفلِ بی‌اثر در مسیر پرداخت + dedupe غیراتمیک → دابل‌سفارش با دابل‌کلیک، و **(۳)** سوراخ ریکانسیلی‌یشن وقتی verify شکست می‌خورد در حالی که پول گرفته شده. **همهٔ این سه مورد به‌همراه چک تطبیق مبلغ (no-op) و OTP سروری، پس از ممیزی توسط تیم بک‌اند رفع و در سورس تأیید شدند** (جزئیات در بخش ۱۵). موارد باقی‌مانده غیربحرانی‌اند: ریسک ریال/تومان (نیازمند تست دستی کانال Saleor) و نبود احراز تلفن برای مهمان. ادغام خارجی پستی همچنان وجود ندارد (لیست ارسال hard-coded است).

---

## ۱۵. وضعیت پس از اعمال اصلاحات (Verification)

این بخش نتیجهٔ بازبینیِ مستقیمِ تغییرات اعمال‌شده روی سه فایل است:
`services/cartLocal.service.ts`, `api/payment.routes.ts`, `services/payment/payment.service.ts` (تغییرات فقط در همین سه فایل؛ `reconciliation.service.ts` دست‌نخورده ماند).

### ۱۵.۱ ✅ کاملاً درست شد

**باگ #۱ — لاک سبد خارج از تراکنش**
- `getOrCreateCart(owner, lock, txClient=db)` حالا یک پارامتر `txClient` گرفته و همهٔ دستوراتش را روی آن اجرا می‌کند.
- پنج تابع نوشتن (`addItem`, `updateItemQuantity`, `removeItem`, `clearCart`, `removeCartVariantIds`) کل read-modify-write را داخل `db.transaction(async (tx) => { const cart = await getOrCreateCart(owner, true, tx); ... await tx.update(...) })` بردند.
- تأیید شد: تمام ۵ فراخوانی `getOrCreateCart(owner, true, tx)` توی فایل به این شکل‌اند؛ دو تا `getOrCreateCart(owner)` باقی‌مانده فقط خواندنی‌اند (lock=false). → **lost-update race بسته شد.**

**باگ #۲ — دابل‌سفارش با دابل‌کلیک**
- در `payment.routes.ts` کل جریان چک‌اوت در `db.transaction(async (tx) => …)` پیچیده شد.
- قفل `FOR UPDATE` روی سبد حالا `tx.execute(...)` است (داخل تراکنش).
- چکِ dedupe (fingerprint)، چکِ `clientReferenceId`، و `INSERT` سفارش همگی روی **یک `tx`** اجرا می‌شوند.
- **نکتهٔ کلیدی:** بلافاصله بعد از ساخت سفارش، سبد داخل همان تراکنش خالی می‌شود:
  ```ts
  await tx.execute(sql`UPDATE carts SET items = '[]'::jsonb WHERE id = ${lockResult.rows[0]!.id}`);
  ```
  پس درخواست دوم که پشت قفل منتظر بود، وقتی قفل را می‌گیرد سبد خالی می‌بیند → «Cart is empty» برمی‌گرداند به‌جای سفارش دوم. → **دابل‌کلیک / back-resubmit کاملاً بسته شد.**

**بخش ۷.۲ — TOCTOU بازپخش callback**
- در `payment.service.ts` کل پردازش callback حالا **یک** `db.transaction` واحد است؛ قفل `FOR UPDATE` در طول فراخوان خارجیِ `verify` زرین‌پال نگه داشته می‌شود. بازپخش هم‌زمان پشت قفل می‌ماند و پس از commit وضعیت `success`/`failed` را می‌بیند و زود برمی‌گردد. → **ریسک دو‑بار نهایی‌سازی بسته شد.**

### ۱۵.۲ ✅ چک تطبیق مبلغ (حل شد)

**بخش ۱۱.۱ — چک تطبیق مبلغ**
- منطق در `payment.service.ts` از قبل درست شده بود (`dbAmount` از ردیف قفل‌شده، برگشت زودهنگام روی mismatch).
- **فیکس ریشه‌ای اعمال شد:** در `gateways/zarinpal.gateway.ts:510` آداپتور حالا برمی‌گرداند `amount: Number(res.data.amount || dbRow.amount)` — یعنی مبلغ واقعی که زرین‌پال در پاسخ verify گزارش کرده (با فال‌بک به دیتابیس فقط اگر گزارش نشده باشد). پس حالا `gatewayAmount` با `dbAmount` مقایسهٔ واقعی می‌شود و mismatch کشف می‌گردد. → **no-op بودن برطرف شد.**

### ۱۵.۳ وضعیت آیتم‌های باقی‌مانده

| مورد | وضعیت | توضیح |
|------|--------|--------|
| سوراخ unreconcilable (باگ #۳ حیاتی) | ✅ حل شد | `reconciliation.service.ts:344` حالا `status IN ('pending','failed')` را sweep می‌کند → تراکنش `failed` (که پولش auto-capture شده) دوباره verify و بازیابی می‌شود. |
| OTP سروری (بخش ۵.۲) | ✅ حل شد (کاربر احراز‌هویت‌شده) | `payment.routes.ts:140-147` و `cartUnified.controller.ts:229-232` اگر `users.is_verified=false` باشد **403** برمی‌گردانند. |
| کد مرده | ✅ پاک شد | `cart.controller.js`, `cart.routes.js`, `cartLocal.routes.js`, `otp-cooldown.service.ts` حذف شدند. |
| ریسک ریال/تومان ۱۰× (بخش ۱۱.۲) | 🔴 هنوز باز (ریسک پیکربندی) | منطق ارز تغییر نکرد (`zarinpal.gateway.ts:301` همچنان IRR مگر 'IRT'). چون چک تطبیق مبلغ حالا کار می‌کند، mismatch در سطح ZarinPal (-50) یا سرور کشف می‌شود، ولی **واحد ارز کانال Saleor باید دستی تطبیق داده شود** تا ۱۰× رخ ندهد. نیاز به تست دستی. |
| OTP برای مهمان | 🟡 نیمه‌باز | چکِ `is_verified` فقط وقتی اجرا می‌شود که `userId` وجود داشته باشد؛ چک‌اوت مهمان همچنان احراز تلفن ندارد (تصمیم بیزینسی). |

### ۱۵.۴ ⚠️ تریدآف جدید (قابل‌توجه برای بار)

در فیکس جدید callback، تراکنش دیتابیس + قفل ردیف در طول فراخوان HTTP به زرین‌پال (تا ۱۵ ثانیه timeout) باز می‌ماند. زیر PgBouncer transaction mode، اتصال برای این مدت به تراکنش بسته است. برای درستی عالی است (callbackها کم‌فرکانس‌اند)، اما در بار بالا روی callbackهای هم‌زمانِ یک تراکنش، آن‌ها سریال می‌شوند و یک critical section طولانی‌تر ایجاد می‌شود. قابل‌قبول، ولی در load-test یادداشت شود.

### ۱۵.۵ خلاصهٔ وضعیت (نهایی پس از فیکس‌های بعدی)

| باگ | قبل | بعد از فیکس |
|-----|------|-------------|
| #۱ لاک سبد (lost update) | 🔴 | ✅ حل |
| #۲ دابل‌سفارش (دابل‌کلیک) | 🔴 | ✅ حل |
| ۷.۲ TOCTOU بازپخش | 🟠 | ✅ حل |
| ۱۱.۱ چک تطبیق مبلغ | 🟡 no-op | ✅ حل |
| #۳ unreconcilable ریکانسیلی‌یشن | 🔴 | ✅ حل |
| ۵.۲ OTP سروری (کاربر احراز‌هویت‌شده) | 🟠 | ✅ حل |
| پاک‌سازی کد مرده | 🟡 | ✅ انجام شد |
| ۱۱.۲ ریال/تومان | 🟠 | 🔴 نیاز به تست دستی کانال Saleor |
| OTP برای مهمان | 🟠 | 🟡 نیمه‌باز (تصمیم بیزینسی) |

### ۱۵.۶ یادداشت پاکسازی
فایل `patch_payment.js` (در ریشهٔ ریپو) اسکریپتِ regex بود که تغییرات `payment.routes.ts` را اعمال کرده است. پس از اعمال، **زائد** است و نباید کامیت شود؛ پیشنهاد حذف یا انتقال به `scripts/` (خارج از ریشه).
