# 🔧 مرجع دستورات - Commands Reference

## 📦 Package Management

### نصب Dependencies:
```bash
cd platform/apps/web
pnpm install
```

### حذف پکیج:
```bash
pnpm remove <package-name>
```

### بررسی پکیج‌های نصب شده:
```bash
pnpm list --depth=0
```

### بررسی پکیج‌های outdated:
```bash
pnpm outdated
```

---

## 🏗️ Build & Development

### Development Mode:
```bash
cd platform/apps/web
pnpm dev
# سرور روی http://localhost:3001 اجرا میشه
```

### Production Build:
```bash
cd platform/apps/web
pnpm build
```

### Start Production:
```bash
cd platform/apps/web
pnpm start
```

### پاک کردن Cache:
```bash
rm -rf .next
rm -rf node_modules/.cache
```

---

## 🐳 Docker Commands

### Build همه سرویس‌ها:
```bash
docker-compose build
```

### اجرای Stack:
```bash
docker-compose up -d
```

### Stop همه سرویس‌ها:
```bash
docker-compose down
```

### Restart یک سرویس:
```bash
docker-compose restart <service-name>

# مثال:
docker-compose restart traefik
docker-compose restart web-frontend
docker-compose restart haproxy-lb
```

### بررسی Logs:
```bash
docker-compose logs -f <service-name>

# مثال:
docker-compose logs -f web-frontend
docker-compose logs -f traefik
docker-compose logs -f haproxy-lb
```

### بررسی وضعیت سرویس‌ها:
```bash
docker-compose ps
```

---

## 🔍 Testing & Analysis

### Lighthouse Test:
```bash
# نصب Lighthouse CLI
npm install -g lighthouse

# تست Performance
lighthouse http://pixelstack.cloud --only-categories=performance --view

# تست همه categories
lighthouse http://pixelstack.cloud --view

# ذخیره نتیجه
lighthouse http://pixelstack.cloud --output=html --output-path=./lighthouse-report.html
```

### Bundle Analysis:
```bash
cd platform/apps/web
pnpm build

# نگاه کن به output:
# chunks/npm..pnpm-*.js → Main bundle size
```

### Load Testing با Apache Bench:
```bash
# نصب Apache Bench
sudo apt-get install apache2-utils  # Ubuntu/Debian
brew install httpd                   # macOS

# تست با 1000 request و 100 concurrent
ab -n 1000 -c 100 http://pixelstack.cloud/

# تست با Keep-Alive
ab -n 1000 -c 100 -k http://pixelstack.cloud/
```

### Load Testing با k6:
```bash
# نصب k6
brew install k6  # macOS
# یا دانلود از: https://k6.io/docs/getting-started/installation/

# تست ساده
k6 run - <<EOF
import http from 'k6/http';
export default function() {
  http.get('http://pixelstack.cloud');
}
EOF
```

---

## 🌐 Network Testing

### بررسی HTTP/2:
```bash
curl -I --http2 http://pixelstack.cloud
# باید ببینی: HTTP/2 200
```

### بررسی Compression:
```bash
curl -I -H "Accept-Encoding: gzip, deflate, br" http://pixelstack.cloud
# باید ببینی: Content-Encoding: br یا gzip
```

### بررسی Headers:
```bash
curl -I http://pixelstack.cloud
```

### بررسی Response Time:
```bash
curl -w "@-" -o /dev/null -s http://pixelstack.cloud <<'EOF'
    time_namelookup:  %{time_namelookup}\n
       time_connect:  %{time_connect}\n
    time_appconnect:  %{time_appconnect}\n
   time_pretransfer:  %{time_pretransfer}\n
      time_redirect:  %{time_redirect}\n
 time_starttransfer:  %{time_starttransfer}\n
                    ----------\n
         time_total:  %{time_total}\n
EOF
```

---

## 📊 Monitoring

### Traefik Dashboard:
```bash
# Browser:
http://localhost:8089
```

### HAProxy Stats:
```bash
# Browser:
http://localhost:8404/stats

# CLI:
echo "show stat" | nc localhost 9999
```

### Grafana:
```bash
# Browser:
http://localhost:3002
# Username: admin
# Password: (از .env)
```

### Prometheus:
```bash
# Browser:
http://localhost:9090
```

### Varnish Stats:
```bash
docker exec varnish-cache varnishstat -1

# Cache Hit Rate:
docker exec varnish-cache varnishstat -1 | grep cache_hit
```

### Redis Stats:
```bash
docker exec pixelstack_redis_master redis-cli --no-auth-warning -a redis_secure_password_2025 INFO stats
```

### PostgreSQL Stats:
```bash
docker exec pixelstack_postgres_primary psql -U pixelstack -d pixelstack_db -c "SELECT * FROM pg_stat_database;"
```

---

## 🔧 Infrastructure Optimization

### فعال‌سازی HTTP/2 در Traefik:
```bash
# 1. ویرایش docker-compose.yml
nano docker-compose.yml

# 2. اضافه کردن به command section:
# - "--entrypoints.web.http2.maxConcurrentStreams=250"

# 3. Restart Traefik
docker-compose restart traefik

# 4. تست
curl -I --http2 http://pixelstack.cloud
```

### بررسی Cache Hit Rate:
```bash
# Varnish
docker exec varnish-cache varnishstat -1 | grep -E "cache_hit|cache_miss"

# محاسبه Hit Rate:
# Hit Rate = cache_hit / (cache_hit + cache_miss) * 100
```

### پاک کردن Cache:
```bash
# Varnish
docker exec varnish-cache varnishadm "ban req.url ~ /"

# NGINX
docker exec nginx-static nginx -s reload
```

---

## 🐛 Debugging

### بررسی Errors در Logs:
```bash
# Web Frontend
docker-compose logs -f web-frontend | grep -i error

# Traefik
docker-compose logs -f traefik | grep -i error

# HAProxy
docker-compose logs -f haproxy-lb | grep -i error
```

### بررسی Memory Usage:
```bash
docker stats

# یا برای یک سرویس خاص:
docker stats web-frontend
```

### بررسی Disk Usage:
```bash
docker system df

# پاک کردن unused resources:
docker system prune -a
```

### بررسی Network:
```bash
docker network ls
docker network inspect pixelstack-network
```

---

## 📝 Git Commands

### بررسی تغییرات:
```bash
git status
git diff
```

### Commit تغییرات:
```bash
git add .
git commit -m "Optimize bundle: Remove framer-motion, reduce 78KB"
```

### بررسی History:
```bash
git log --oneline --graph --all
```

### بازگشت به Commit قبلی:
```bash
# Soft reset (تغییرات حفظ میشه)
git reset --soft HEAD~1

# Hard reset (تغییرات پاک میشه)
git reset --hard HEAD~1
```

---

## 🔐 Security

### بررسی Vulnerabilities:
```bash
cd platform/apps/web
pnpm audit

# Fix vulnerabilities:
pnpm audit --fix
```

### بررسی Outdated Packages:
```bash
pnpm outdated
```

### Update همه Packages:
```bash
pnpm update
```

---

## 📊 Performance Profiling

### Next.js Build Analysis:
```bash
cd platform/apps/web

# با ANALYZE=true
ANALYZE=true pnpm build
```

### React DevTools Profiler:
```
1. نصب React DevTools extension
2. باز کردن DevTools
3. رفتن به tab Profiler
4. کلیک روی Record
5. انجام عملیات
6. کلیک روی Stop
```

### Chrome DevTools Performance:
```
1. باز کردن DevTools (F12)
2. رفتن به tab Performance
3. کلیک روی Record
4. Reload صفحه
5. کلیک روی Stop
6. تحلیل نتایج
```

---

## 🚀 Deployment

### Build Production Image:
```bash
docker-compose build web-frontend
```

### Push به Registry:
```bash
docker tag pixelstack_web_frontend registry.example.com/web-frontend:latest
docker push registry.example.com/web-frontend:latest
```

### Deploy:
```bash
docker-compose up -d web-frontend
```

---

## 📚 مستندات

### مشاهده مستندات:
```bash
# در پروژه:
cat OPTIMIZATION-PROGRESS.md
cat INFRASTRUCTURE-OPTIMIZATION-GUIDE-FA.md
cat FINAL-OPTIMIZATION-SUMMARY-FA.md
```

### ویرایش مستندات:
```bash
nano OPTIMIZATION-PROGRESS.md
```

---

## 🆘 Troubleshooting

### مشکل در Build:
```bash
# 1. پاک کردن cache
rm -rf .next
rm -rf node_modules

# 2. نصب مجدد
pnpm install

# 3. Build دوباره
pnpm build
```

### مشکل در Docker:
```bash
# 1. Stop همه
docker-compose down

# 2. پاک کردن volumes
docker-compose down -v

# 3. Build دوباره
docker-compose build --no-cache

# 4. اجرا
docker-compose up -d
```

### مشکل در Network:
```bash
# 1. بررسی ports
netstat -tulpn | grep LISTEN

# 2. Kill process روی port
kill -9 $(lsof -t -i:3000)

# 3. Restart Docker
sudo systemctl restart docker
```

---

## 📞 Quick Reference

### سرویس‌های اصلی:
| سرویس | Port | URL |
|-------|------|-----|
| Web Frontend | 3000 | http://pixelstack.cloud |
| Traefik Dashboard | 8089 | http://localhost:8089 |
| HAProxy Stats | 8404 | http://localhost:8404/stats |
| Grafana | 3002 | http://localhost:3002 |
| Prometheus | 9090 | http://localhost:9090 |

### فایل‌های مهم:
| فایل | توضیح |
|------|--------|
| docker-compose.yml | تنظیمات Infrastructure |
| platform/apps/web/next.config.ts | تنظیمات Next.js |
| performance/haproxy/haproxy.cfg | تنظیمات HAProxy |
| performance/varnish/default.vcl | تنظیمات Varnish |
| performance/nginx/nginx.conf | تنظیمات NGINX |

---

**تاریخ ایجاد**: 2025
**آخرین بروزرسانی**: بعد از بهینه‌سازی
**وضعیت**: ✅ آماده برای استفاده
