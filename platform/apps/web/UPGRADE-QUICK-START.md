# 🚀 راهنمای سریع آپدیت Next.js 16

## نصب سریع (3 دقیقه)

```bash
cd platform/apps/web

# 1. پاک کردن cache
rm -rf .next node_modules/.cache

# 2. نصب
pnpm install

# 3. تست
pnpm dev
```

## ✅ تغییرات اعمال شده

- Next.js: 15.4.5 → 16.0.0
- React: 19.1.0 → 19.2.0
- middleware.ts → proxy.ts
- revalidateTag آپدیت شد
- Image config بهینه شد

## 📖 اسناد کامل

- [NEXTJS-16-CHANGES-FA.md](./NEXTJS-16-CHANGES-FA.md) - خلاصه کامل به فارسی
- [NEXTJS-16-MIGRATION.md](./NEXTJS-16-MIGRATION.md) - راهنمای تفصیلی

## 🎯 ویژگی‌های جدید

- Turbopack (2-5x سریع‌تر)
- Cache Components با "use cache"
- React 19.2 features
- APIهای cache جدید

## ⚡ اگر مشکلی پیش آمد

```bash
# پاک کردن کامل
rm -rf .next node_modules/.cache node_modules

# نصب مجدد
pnpm install

# اجرا
pnpm dev
```

موفق باشید! 🎉
