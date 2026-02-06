# PixelStack - راهنمای کامل تبدیل به Kubernetes

## ✅ چیزهایی که انجام شده

### 📁 ساختار فایل‌های ایجاد شده

```
k8s/
├── 00-namespace.yaml           # Namespace اصلی
├── 01-secrets.yaml             # رمزها و اطلاعات حساس
├── 02-configmap.yaml           # تنظیمات عمومی
├── 03-storage.yaml             # PersistentVolumes و PVCs
├── 04-app-configs.yaml         # ConfigMaps اختصاصی (PostgreSQL, Redis, Verdaccio)
├── 10-postgres.yaml            # PostgreSQL Cluster (Primary + 2 Replicas + PgBouncer)
├── 11-redis.yaml               # Redis Cluster (Master + 2 Replicas + Sentinels)
├── 12-infrastructure.yaml      # Traefik, ClickHouse, MinIO, Jaeger, Verdaccio, Ops-Center
├── 13-backend-apps.yaml        # Custom API, Strapi, Artemis API, Saleor (API + Worker + DB)
├── 14-frontend-apps.yaml       # Web, Admin, Artemis, Saleor Dashboard, ServerFrontend
├── 20-services.yaml            # تمام Kubernetes Services
├── 30-ingress.yaml             # Ingress Rules و Traefik Middlewares
├── 40-hpa.yaml                 # Horizontal Pod Autoscalers
├── deploy.sh                   # اسکریپت دیپلوی خودکار
├── local-setup.sh              # راه‌اندازی Minikube/Kind
├── cleanup.sh                  # پاک‌سازی منابع
├── health-check.sh             # بررسی سلامت کلاستر
├── generate-secrets.sh         # تولید رمزهای امن
├── Makefile                    # دستورات راحت
├── README.md                   # مستندات کامل
├── QUICKSTART.md               # راهنمای سریع
└── .env.example                # نمونه تنظیمات
```

## 🚀 نحوه تست روی سیستم خودتان

### گزینه 1: استفاده از Minikube (پیشنهادی برای تست)

```bash
# 1. نصب Minikube (اگر نصب نیست)
curl -LO https://storage.googleapis.com/minikube/releases/latest/minikube-linux-amd64
sudo install minikube-linux-amd64 /usr/local/bin/minikube

# 2. راه‌اندازی خودکار
cd k8s
chmod +x *.sh
./local-setup.sh
# این اسکریپت Minikube را راه‌اندازی کرده و /etc/hosts را تنظیم می‌کند

# 3. دیپلوی پروژه
./deploy.sh

# 4. بررسی وضعیت
./health-check.sh
```

### گزینه 2: استفاده از Kind (Kubernetes in Docker)

```bash
# 1. نصب Kind
curl -Lo ./kind https://kind.sigs.k8s.io/dl/latest/kind-linux-amd64
chmod +x ./kind
sudo mv ./kind /usr/local/bin/kind

# 2. راه‌اندازی
cd k8s
./local-setup.sh
# در منو، گزینه Kind را انتخاب کنید

# 3. دیپلوی
./deploy.sh

# 4. تست
./health-check.sh
```

### گزینه 3: استفاده از Makefile (ساده‌ترین)

```bash
cd k8s

# راه‌اندازی محیط
make local-setup

# دیپلوی
make deploy

# بررسی وضعیت
make status

# مشاهده لاگ‌ها
make logs-api
make logs-frontend

# تست اتصال
make port-forward-api  # در ترمینال دیگری
curl http://localhost:4000/health
```

## 📊 بررسی موفقیت دیپلوی

### 1. بررسی Pods

```bash
kubectl get pods -n pixelstack
```

باید ببینید:
- `postgres-primary-0` → Running
- `redis-master-0` → Running
- `custom-api-xxx` → Running (چند replica)
- `web-frontend-xxx` → Running
- و بقیه سرویس‌ها...

### 2. بررسی Services

```bash
kubectl get svc -n pixelstack
```

### 3. بررسی Ingress

```bash
kubectl get ingress -n pixelstack
```

### 4. تست دسترسی

اگر Minikube استفاده می‌کنید:

```bash
# دریافت IP
minikube ip

# افزودن به /etc/hosts
echo "$(minikube ip) pixelstack.local admin.pixelstack.local" | sudo tee -a /etc/hosts

# تست
curl http://pixelstack.local
```

برای Kind (که روی localhost است):
```bash
curl http://pixelstack.local
```

## 🔍 عیب‌یابی مشکلات احتمالی

### مشکل 1: پادها Pending هستند

```bash
# بررسی چرایی
kubectl describe pod <pod-name> -n pixelstack

# معمولاً به دلیل کمبود منابع است
# افزایش منابع Minikube:
minikube delete
minikube start --cpus=4 --memory=8192 --disk-size=50g
```

### مشکل 2: ImagePullBackOff

این یعنی image پیدا نشد. برای imageهای خودتان:

```bash
# برای Minikube
eval $(minikube docker-env)
cd /path/to/your/app
docker build -t custom-api:latest .

# برای Kind
docker build -t custom-api:latest .
kind load docker-image custom-api:latest --name pixelstack
```

### مشکل 3: CrashLoopBackOff

```bash
# مشاهده لاگ
kubectl logs <pod-name> -n pixelstack
kubectl logs <pod-name> -n pixelstack --previous

# مشاهده جزئیات
kubectl describe pod <pod-name> -n pixelstack
```

### مشکل 4: دسترسی به دامنه‌ها

```bash
# بررسی /etc/hosts
cat /etc/hosts | grep pixelstack

# اگر خالی است، دستی اضافه کنید:
echo "$(minikube ip) pixelstack.local admin.pixelstack.local api.pixelstack.local" | sudo tee -a /etc/hosts
```

## 📝 تنظیمات پیش از دیپلوی Production

### 1. تغییر رمزها

```bash
cd k8s
# تولید رمزهای امن
./generate-secrets.sh

# یا دستی ویرایش
vim 01-secrets.yaml
# تمام مقادیر با "_CHANGE_ME" را تغییر دهید
```

### 2. تنظیم Domain واقعی

```bash
# در فایل 30-ingress.yaml
# تغییر دهید:
# pixelstack.local → yourdomain.com
# admin.pixelstack.local → admin.yourdomain.com
```

### 3. تنظیم Registry برای Images

در فایل‌های deployment (13 و 14)، تغییر دهید:
```yaml
image: your-registry/custom-api:latest
```

به:
```yaml
image: registry.yourdomain.com/custom-api:v1.0.0
```

### 4. افزایش Resource Limits

برای production، در فایل‌های deployment منابع را افزایش دهید:

```yaml
resources:
  requests:
    cpu: "1000m"
    memory: "2Gi"
  limits:
    cpu: "4000m"
    memory: "8Gi"
```

## 🎯 دستورات روزمره

```bash
# مشاهده وضعیت کلی
make status

# مشاهده لاگ‌ها
make logs-api
make logs-strapi
make logs-frontend

# Restart سرویس‌ها
make restart
make restart-api

# Scale کردن
kubectl scale deployment/web-frontend --replicas=5 -n pixelstack

# Port forward برای دسترسی مستقیم
make port-forward-postgres  # PostgreSQL
make port-forward-redis     # Redis
make port-forward-api       # API

# پاک‌سازی
make clean
```

## 📈 مانیتورینگ

```bash
# Dashboard Minikube
minikube dashboard

# Traefik Dashboard
open http://traefik.pixelstack.local

# Jaeger Tracing
open http://jaeger.pixelstack.local

# مصرف منابع
kubectl top nodes
kubectl top pods -n pixelstack
```

## ✨ ویژگی‌های پیاده‌سازی شده

✅ **High Availability**:
- PostgreSQL با 2 replica
- Redis با 2 replica + Sentinel
- Load balancing با PgBouncer
- Multi-replica deployments

✅ **Auto-scaling**:
- HPA برای API ها
- HPA برای Frontendها
- Scale بر اساس CPU/Memory

✅ **Storage**:
- PersistentVolumes برای دیتابیس‌ها
- Separate volumes برای هر سرویس
- StorageClass تعریف شده

✅ **Networking**:
- Ingress با Traefik
- Internal service discovery
- Rate limiting middleware
- Security headers

✅ **Monitoring**:
- Jaeger برای tracing
- Health checks
- Readiness/Liveness probes

✅ **Security**:
- Secrets management
- Network policies (در فایل‌های اضافی)
- RBAC برای Traefik

## 🔄 مراحل بعدی (اختیاری)

1. **نصب Cert-Manager** برای SSL خودکار
2. **پیاده‌سازی CI/CD** با ArgoCD یا Flux
3. **نصب Prometheus/Grafana** برای مانیتورینگ پیشرفته
4. **پیکربندی Backup** خودکار
5. **تنظیم Log Aggregation** با ELK یا Loki

## 💡 نکات مهم

1. **برای تست محلی**: Minikube کافی است
2. **برای Production**: از managed Kubernetes استفاده کنید (EKS, GKE, AKS)
3. **Resource Limits**: حتماً برای production تنظیم کنید
4. **Backup Strategy**: حتماً backup از دیتابیس‌ها بگیرید
5. **Monitoring**: در production حتماً monitoring فعال کنید

## 🆘 دریافت کمک

در صورت بروز مشکل:

1. ✅ اول `./health-check.sh` را اجرا کنید
2. ✅ لاگ‌ها را بررسی کنید: `make logs`
3. ✅ Events را چک کنید: `make events`
4. ✅ مستندات را مطالعه کنید: `k8s/README.md`
5. ✅ از `kubectl describe` استفاده کنید

---

**تبریک! پروژه شما آماده اجرا در Kubernetes است! 🎉**
