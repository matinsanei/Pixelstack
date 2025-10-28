# 🎯 CLI بروزرسانی شد!

## ✨ تغییرات اعمال شده

### منوی Database Operations کامل بازنویسی شد

**منوی جدید شامل:**

#### 🔥 Enterprise Database Stack (جدید)
1. **Start Database Infrastructure** - راه‌اندازی کامل زیرساخت
2. **Database Health Check** - بررسی سلامت تمام سرویس‌ها
3. **PostgreSQL Cluster Shell** - دسترسی به Primary/Replicas/PgBouncer
4. **Redis Cluster Shell** - دسترسی به Master/Replicas/Sentinel
5. **ClickHouse Shell** - دسترسی به Shard 1 & 2
6. **Create Full Backup** - Backup خودکار تمام دیتابیس‌ها
7. **Show Monitoring Dashboards** - دسترسی به Grafana, Prometheus, etc.

#### 📦 Legacy Databases
8. MongoDB Shell (Legacy)
9. PostgreSQL Shell (Saleor)
10. View Database Logs

---

## 🚀 نحوه استفاده

```bash
# اجرای CLI
cd /home/matin/IgniteStack
./ignite-cli.sh

# از منو گزینه 7 رو انتخاب کن: Database Operations
# بعد هر یک از گزینه‌های جدید رو امتحان کن
```

---

## 🎮 توابع جدید CLI

### 1️⃣ start_db_infrastructure()
- چک می‌کنه .env وجود داره یا نه
- اسکریپت start.sh رو اجرا می‌کنه
- لیست تمام URL های دسترسی رو نشون میده

### 2️⃣ run_db_health_check()
- health-check.sh رو اجرا می‌کنه
- وضعیت تمام سرویس‌ها رو نمایش میده
- Success rate رو گزارش میده

### 3️⃣ postgresql_cluster_shell()
- انتخاب بین Primary, Replica 1, Replica 2, PgBouncer
- اتصال مستقیم به psql

### 4️⃣ redis_cluster_shell()
- انتخاب بین Master, Replica 1, Replica 2, Sentinel
- اتصال مستقیم به redis-cli

### 5️⃣ clickhouse_shell()
- انتخاب بین Shard 1 & Shard 2
- اتصال به clickhouse-client

### 6️⃣ create_full_backup()
- backup.sh رو اجرا می‌کنه
- Progress bar نشون میده
- مسیر فایل backup رو میده

### 7️⃣ show_monitoring_dashboards()
- لیست کامل URL ها
- Username & Password
- باز کردن خودکار Grafana در مرورگر

---

## 🎨 ویژگی‌های بصری

- ✅ رنگ‌بندی حرفه‌ای
- ✅ Emoji های توضیحی
- ✅ Progress bars
- ✅ پیام‌های واضح Success/Error
- ✅ Navigation ساده

---

## 📝 مثال استفاده

```bash
# اجرای CLI
./ignite-cli.sh

# انتخاب گزینه 7 (Database Operations)
Choose option [0-13]: 7

# انتخاب گزینه 1 (Start Database Infrastructure)
Choose option [0-10]: 1

# CLI به طور خودکار:
# ✅ .env رو چک می‌کنه
# ✅ database infrastructure رو start می‌کنه
# ✅ تمام URL ها رو نشون میده
```

---

**🎉 CLI آماده استفاده است!**
