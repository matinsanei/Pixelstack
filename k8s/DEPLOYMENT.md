# PixelStack Kubernetes Deployment

## 🚀 Quick Start - Deploy همه چیز از صفر

```bash
cd k8s
./deploy-all.sh
```

این اسکریپت:
1. ✅ Minikube رو چک می‌کنه (اگه نباشه start می‌کنه)
2. ✅ Docker images رو به Minikube load می‌کنه
3. ✅ Secrets و ConfigMaps رو از `.env` مرکزی می‌سازه
4. ✅ تمام infrastructure رو deploy می‌کنه (Database, Redis, MinIO, etc.)
5. ✅ تمام applications رو deploy می‌کنه (Saleor, Strapi, Frontends, etc.)
6. ✅ Monitoring stack رو راه می‌اندازه (Prometheus, Grafana, etc.)
7. ✅ Saleor database رو initialize می‌کنه

## 🧹 پاک کردن همه چیز

```bash
cd k8s
./cleanup-all.sh
```

## 📋 نیازمندی‌ها

- Docker Desktop یا Docker Engine
- Minikube (v1.30+)
- kubectl (v1.28+)
- حداقل 12GB RAM و 8 CPU cores برای Minikube

## 🔧 تنظیمات اولیه

### 1. فایل `.env` مرکزی

همه تنظیمات در فایل `/home/matin/Desktop/dev/IgniteStack-Enterprise/.env` هست:

```bash
# Database passwords
STRAPI_DB_PASSWORD=pixelstack_secure_password_2025
SALEOR_DB_PASSWORD=strongSaleorPassword123

# Redis
REDIS_PASSWORD=redis_secure_password_2025

# Saleor Keys
SALEOR_SECRET_KEY=your-very-long-secret-key-here

# URLs
DOMAIN_NAME=pixelstack.cloud
```

### 2. RSA Private Key

کلید RSA در `private_key.pem` باید در ریشه پروژه باشه. این کلید:
- توسط `config-manager.sh` خونده میشه
- به عنوان Kubernetes Secret (`saleor-rsa-key`) ساخته میشه
- به saleor-api mount میشه در `/app/private_key.pem`

## 📦 ساختار فایل‌ها

```
k8s/
├── deploy-all.sh              # اسکریپت deploy کامل
├── cleanup-all.sh             # اسکریپت cleanup
├── lib/
│   └── config-manager.sh      # مدیریت configs و secrets
├── config/
│   └── environments/          # فایل‌های env تولید شده
├── 01-namespace.yaml          # Namespace
├── 05-postgres-cluster.yaml   # PostgreSQL
├── 06-redis-cluster.yaml      # Redis Cluster
├── 08-minio-cluster.yaml      # MinIO Storage
├── 13-backend-apps.yaml       # Backend services (Saleor, Strapi)
├── 14-frontend-apps.yaml      # Frontend apps
├── 15-monitoring-tools.yaml   # Prometheus, Grafana, etc.
├── 20-services.yaml           # Kubernetes Services
└── 21-ingress.yaml            # Ingress rules
```

## 🌐 دسترسی به سرویس‌ها

بعد از deploy، در یک terminal جدا این دستور رو اجرا کن:

```bash
minikube tunnel
```

سپس می‌تونی به این آدرس‌ها دسترسی داشته باشی:

- **Frontend:** http://pixelstack.cloud
- **Saleor API:** http://api-saleor.pixelstack.cloud/graphql/
- **Strapi CMS:** http://cms.pixelstack.cloud
- **Grafana:** http://monitoring.pixelstack.cloud
- **Traefik Dashboard:** http://traefik.pixelstack.cloud

## 🔍 بررسی وضعیت

```bash
# همه پادها
kubectl get pods -n pixelstack

# سرویس‌ها
kubectl get svc -n pixelstack

# لاگ یک pod
kubectl logs -n pixelstack <pod-name>

# دسترسی به pod
kubectl exec -it -n pixelstack <pod-name> -- bash
```

## 📝 نکات مهم

### تغییرات دائمی vs موقت

❌ **اشتباه** (تغییرات موقت):
```bash
kubectl patch deployment saleor-api ...
kubectl set image deployment/saleor-api ...
```
این تغییرات فقط در cluster هستن و با redeploy از بین می‌رن!

✅ **درست** (تغییرات دائمی):
1. فایل YAML رو edit کن: `k8s/13-backend-apps.yaml`
2. تغییرات رو commit کن
3. دوباره apply کن: `kubectl apply -f 13-backend-apps.yaml`

### Docker Images

Images باید قبل از deploy ساخته بشن:

```bash
# در ریشه پروژه
docker compose build saleor-api
docker compose build strapi-enterprise
docker compose build custom-api
# ... etc
```

## 🐛 Troubleshooting

### Pod در حالت CrashLoopBackOff

```bash
kubectl logs -n pixelstack <pod-name>
kubectl describe pod -n pixelstack <pod-name>
```

### ImagePullBackOff

Image رو به Minikube load کن:

```bash
minikube image load <image-name>:latest
```

### Password Authentication Failed

مطمئن شو که passwords در `.env` مرکزی درست هستن و:

```bash
cd k8s
bash lib/config-manager.sh create development
bash lib/config-manager.sh secrets development pixelstack
```

## 🔄 Workflow توسعه

1. **تغییر کد:**
   ```bash
   # کد رو تغییر بده
   vim saleor-core/saleor/...
   ```

2. **Build image:**
   ```bash
   docker compose build saleor-api
   ```

3. **Load به Minikube:**
   ```bash
   minikube image load pixelstack/saleor-api:latest
   ```

4. **Restart pod:**
   ```bash
   kubectl delete pod -n pixelstack -l app=saleor-api
   ```

## 📊 Monitoring

Grafana در `http://monitoring.pixelstack.cloud` (بعد از `minikube tunnel`)

Default credentials:
- Username: admin
- Password: (از Secret بخون)

```bash
kubectl get secret pixelstack-secrets -n pixelstack -o jsonpath='{.data.GRAFANA_PASSWORD}' | base64 -d
```
