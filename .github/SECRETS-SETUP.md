# 🔐 GitHub Secrets Setup Guide

این فایل راهنمای تنظیم secrets برای CI/CD پایپلاین IgniteStack است.

## 🔑 Required Secrets

به `Settings` → `Secrets and variables` → `Actions` برو و این secrets رو اضافه کن:

### 1️⃣ SSH_PRIVATE_KEY
کلید SSH برای اتصال به سرور production

```bash
# روی سرور لوکال خودت اجرا کن:
cat ~/.ssh/id_rsa
# یا اگر نداری، یکی بساز:
ssh-keygen -t rsa -b 4096 -C "github-actions@ignitestack"
```

**مقدار:** کل محتوای کلید private (شامل `-----BEGIN RSA PRIVATE KEY-----`)

---

### 2️⃣ SSH_USER
نام کاربری برای SSH به سرور

**مقدار:** `matin`

---

### 3️⃣ SLACK_WEBHOOK (اختیاری)
Webhook URL برای اطلاع‌رسانی در Slack

**مقدار:** `https://hooks.slack.com/services/YOUR/WEBHOOK/URL`

اگر نمی‌خوای از Slack استفاده کنی، این بخش از workflow رو کامنت کن.

---

## 🚀 فعال‌سازی CI/CD

### گام 1: اضافه کردن SSH Key به سرور

```bash
# روی سرور production اجرا کن:
mkdir -p ~/.ssh
chmod 700 ~/.ssh

# Public key رو که ساختی اضافه کن:
cat >> ~/.ssh/authorized_keys << 'EOF'
[محتوای فایل id_rsa.pub]
EOF

chmod 600 ~/.ssh/authorized_keys
```

### گام 2: تست اتصال SSH

```bash
# روی سیستم محلی تست کن:
ssh matin@192.168.183.128 "echo 'SSH Connection Successful!'"
```

### گام 3: Push کن و شاهد جادو باش! ✨

```bash
git add .
git commit -m "🚀 Add CI/CD pipeline"
git push origin Reddy-Production
```

---

## 📊 پایپلاین شامل:

✅ **Code Quality Check** - بررسی کیفیت و امنیت کد  
✅ **Security Scan** - اسکن آسیب‌پذیری‌ها با Trivy  
✅ **Docker Build** - ساخت تمام سرویس‌ها  
✅ **Integration Tests** - تست یکپارچگی  
✅ **Auto Deploy** - استقرار خودکار روی production  
✅ **Health Check** - بررسی سلامت سرویس‌ها  
✅ **Performance Test** - تست سرعت با Lighthouse  
✅ **Auto Rollback** - بازگشت خودکار در صورت خطا  
✅ **Notifications** - اطلاع‌رسانی نتایج  

---

## 🎯 مزایا:

🚀 **Deploy سریع** - کمتر از 5 دقیقه  
🛡️ **امن** - بررسی امنیتی قبل از هر deploy  
🔄 **Rollback خودکار** - در صورت مشکل برمی‌گرده  
📊 **گزارش کامل** - Performance و Security Reports  
🎨 **تمیز و حرفه‌ای** - با emoji و رنگ‌بندی زیبا  

---

## 🔧 تنظیمات پیشرفته (اختیاری)

### کش Docker برای سرعت بیشتر:

Pipeline از GitHub Actions Cache استفاده می‌کنه که build رو تا 10x سریع‌تر می‌کنه!

### Multi-stage deployment:

می‌تونی environments مختلف تعریف کنی:
- `develop` → سرور تست
- `staging` → سرور پیش‌تولید  
- `Reddy-Production` → سرور اصلی

---

## 🐛 عیب‌یابی

### اگر deployment fail شد:

1. برو به `Actions` tab در GitHub
2. روی failed workflow کلیک کن
3. لاگ‌ها رو چک کن
4. مشکل رو fix کن و دوباره push کن

### اگر SSH connect نشد:

```bash
# چک کن که SSH service روی سرور فعاله:
sudo systemctl status sshd

# چک کن که firewall باز باشه:
sudo ufw allow 22
```

---

## 📝 Workflow Triggers

Pipeline در این حالات اجرا میشه:

- ✅ Push به `Reddy-Production`, `main`, یا `develop`
- ✅ Pull Request به `Reddy-Production` یا `main`
- ⚡ دستی از Actions tab

---

**🎉 حالا هر بار که push می‌کنی، IgniteStack خودکار deploy میشه!**
