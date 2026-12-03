# PixelStack Kubernetes Deployment Guide

این راهنما برای استقرار پلتفرم PixelStack در Kubernetes طراحی شده است.

## 📋 پیش‌نیازها

- کلاستر Kubernetes نسخه 1.24 یا بالاتر
- `kubectl` نصب شده و پیکربندی شده
- حداقل منابع: 
  - 16 CPU Cores
  - 32 GB RAM
  - 500 GB Storage
- StorageClass پیکربندی شده برای PersistentVolumes

## 📦 معماری

پروژه شامل این سرویس‌ها است:

### زیرساخت
- **Traefik**: Reverse Proxy و Ingress Controller
- **PostgreSQL**: پایگاه داده اصلی (Primary + 2 Replicas)
- **PgBouncer**: Connection Pooler
- **Redis**: Cache و Session Management (Master + 2 Replicas + 3 Sentinels)
- **ClickHouse**: دیتابیس آنالیتیک
- **MinIO**: Object Storage
- **Verdaccio**: Private NPM Registry
- **Jaeger**: Distributed Tracing

### Backend Services
- **Custom API**: سرویس API اصلی (پورت 4000)
- **Strapi Enterprise**: Headless CMS (پورت 1337)
- **Artemis API**: سرویس Artemis (پورت 5000)
- **Saleor API**: پلتفرم e-commerce (پورت 8000)
- **Ops Center**: مرکز مدیریت و عملیات (پورت 10101)

### Frontend Applications
- **Web Frontend**: وب اپلیکیشن اصلی (پورت 3000)
- **Admin Frontend**: پنل ادمین (پورت 3001)
- **Artemis Frontend**: رابط کاربری Artemis (پورت 3002)
- **Saleor Dashboard**: داشبورد فروشگاه (پورت 9000)
- **Server Frontend**: رابط سرور (پورت 3010)

## 🚀 نصب و استقرار

### مرحله 1: آماده‌سازی تصاویر Docker

قبل از استقرار، باید تصاویر Docker خود را بسازید و به رجیستری خود push کنید:

\`\`\`bash
# ساخت و push تصاویر
docker build -t your-registry/custom-api:latest ./cms-middleware
docker push your-registry/custom-api:latest

docker build -t your-registry/strapi-enterprise:latest ./cms-enterprise
docker push your-registry/strapi-enterprise:latest

docker build -t your-registry/rust-gateway:latest ./rust-gateway
docker push your-registry/rust-gateway:latest

docker build -t your-registry/web-frontend:latest ./serverfrontend
docker push your-registry/web-frontend:latest

# و بقیه تصاویر...
\`\`\`

### مرحله 2: بروزرسانی فایل‌های Kubernetes

در فایل‌های زیر، `your-registry` را با آدرس رجیستری خود جایگزین کنید:

- `k8s/12-infrastructure.yaml` (ops-center)
- `k8s/13-backend-apps.yaml` (custom-api, strapi-enterprise, artemis-api)
- `k8s/14-frontend-apps.yaml` (همه فرانت‌اندها)

### مرحله 3: بروزرسانی Secrets

فایل `k8s/01-secrets.yaml` را ویرایش کنید و رمزهای عبور واقعی خود را جایگزین کنید:

\`\`\`bash
# یا از kubectl برای ساخت Secret استفاده کنید
kubectl create secret generic pixelstack-secrets \\
  --from-literal=POSTGRES_PASSWORD='your-strong-password' \\
  --from-literal=REDIS_PASSWORD='your-redis-password' \\
  --namespace=pixelstack
\`\`\`

⚠️ **مهم**: هرگز رمزهای عبور پیش‌فرض را در محیط production استفاده نکنید!

### مرحله 4: ساخت دایرکتوری‌های Storage

در نودهای Kubernetes، دایرکتوری‌های زیر را بسازید:

\`\`\`bash
sudo mkdir -p /mnt/data/pixelstack/{postgres-primary,postgres-replica-1,postgres-replica-2}
sudo mkdir -p /mnt/data/pixelstack/{redis-master,redis-replica-1,redis-replica-2}
sudo mkdir -p /mnt/data/pixelstack/{clickhouse,minio,verdaccio,saleor-db}
sudo chown -R 999:999 /mnt/data/pixelstack/postgres-*
sudo chown -R 999:999 /mnt/data/pixelstack/redis-*
\`\`\`

### مرحله 5: استقرار به ترتیب

\`\`\`bash
# 1. Namespace و Secrets
kubectl apply -f k8s/00-namespace.yaml
# 01-secrets.yaml دیگر در مخزن نیست. از روی قالب deploy/examples/01-secrets.example.yaml
# یک Secret امن با SealedSecrets/External Secrets بسازید و سپس:
# kubectl apply -f <your-sealed-secret>.yaml
kubectl apply -f k8s/02-configmap.yaml

# 2. Storage
kubectl apply -f k8s/03-storage.yaml

# 3. App Configs
kubectl apply -f k8s/04-app-configs.yaml

# 4. Database Layer
kubectl apply -f k8s/10-postgres.yaml
kubectl apply -f k8s/11-redis.yaml

# صبر کنید تا دیتابیس‌ها آماده شوند
kubectl wait --for=condition=ready pod -l app=postgres-primary -n pixelstack --timeout=300s
kubectl wait --for=condition=ready pod -l app=redis-master -n pixelstack --timeout=300s

# 5. Infrastructure Services
kubectl apply -f k8s/12-infrastructure.yaml

# 6. Backend Applications
kubectl apply -f k8s/13-backend-apps.yaml

# 7. Frontend Applications
kubectl apply -f k8s/14-frontend-apps.yaml

# 8. Services
kubectl apply -f k8s/20-services.yaml

# 9. Ingress
kubectl apply -f k8s/30-ingress.yaml

# 10. Autoscaling
kubectl apply -f k8s/40-autoscaling.yaml
\`\`\`

### استقرار همه فایل‌ها یکجا

\`\`\`bash
# استقرار همه فایل‌ها به ترتیب
# توجه: قالب Secret در deploy/examples/ قرار دارد و خارج از این مسیر است.
kubectl apply -f k8s/ --recursive
\`\`\`

## 🔍 بررسی وضعیت

\`\`\`bash
# بررسی وضعیت Pods
kubectl get pods -n pixelstack

# بررسی وضعیت Services
kubectl get svc -n pixelstack

# بررسی وضعیت Ingress
kubectl get ingress -n pixelstack

# مشاهده لاگ‌های یک Pod
kubectl logs -f <pod-name> -n pixelstack

# بررسی وضعیت StatefulSets
kubectl get statefulsets -n pixelstack

# بررسی وضعیت PersistentVolumeClaims
kubectl get pvc -n pixelstack
\`\`\`

## 🌐 دسترسی به سرویس‌ها

بعد از استقرار موفق، سرویس‌ها در آدرس‌های زیر در دسترس خواهند بود:

### Frontend URLs
- **وب اصلی**: https://pixelstack.cloud
- **پنل ادمین**: https://admin.pixelstack.cloud
- **Artemis**: https://artemis.pixelstack.cloud
- **Server Frontend**: https://server.pixelstack.cloud

### Backend URLs
- **API اصلی**: https://api.pixelstack.cloud
- **Strapi CMS**: https://cms.pixelstack.cloud
- **Artemis API**: https://artemis-api.pixelstack.cloud
- **Saleor Shop**: https://shop.pixelstack.cloud
- **Saleor Admin**: https://shop-admin.pixelstack.cloud

### Infrastructure URLs
- **Ops Center**: https://ops.pixelstack.cloud
- **Verdaccio**: https://registry.pixelstack.cloud
- **MinIO Console**: https://minio.pixelstack.cloud
- **Jaeger Tracing**: https://jaeger.pixelstack.cloud
- **Traefik Dashboard**: https://traefik.pixelstack.cloud

⚠️ **نکته**: برای استفاده در محیط واقعی، باید DNS را به LoadBalancer IP اشاره دهید.

## 📊 مانیتورینگ و مقیاس‌پذیری

### Horizontal Pod Autoscaling

HPA برای سرویس‌های زیر فعال است:

- Custom API: 3-10 replicas
- Web Frontend: 3-15 replicas
- Strapi: 2-8 replicas
- Saleor API: 2-10 replicas
- Artemis API: 2-8 replicas
- PgBouncer: 2-5 replicas

### مشاهده وضعیت Autoscaling

\`\`\`bash
kubectl get hpa -n pixelstack
kubectl describe hpa <hpa-name> -n pixelstack
\`\`\`

## 🔧 عیب‌یابی

### مشکلات رایج

1. **Pod در حالت Pending**
   \`\`\`bash
   kubectl describe pod <pod-name> -n pixelstack
   # بررسی کنید که Storage و منابع کافی وجود دارد
   \`\`\`

2. **مشکل در اتصال به Database**
   \`\`\`bash
   # بررسی لاگ PostgreSQL
   kubectl logs -f postgres-primary-0 -n pixelstack
   
   # تست اتصال
   kubectl exec -it postgres-primary-0 -n pixelstack -- psql -U pixelstack
   \`\`\`

3. **مشکل در Redis**
   \`\`\`bash
   # بررسی وضعیت Redis
   kubectl exec -it redis-master-0 -n pixelstack -- redis-cli -a <password> ping
   
   # بررسی Sentinel
   kubectl exec -it <sentinel-pod> -n pixelstack -- redis-cli -p 26379 sentinel masters
   \`\`\`

## 🔄 بروزرسانی

\`\`\`bash
# بروزرسانی یک Deployment
kubectl set image deployment/<deployment-name> \\
  <container-name>=your-registry/image:new-tag \\
  -n pixelstack

# یا با apply
kubectl apply -f k8s/13-backend-apps.yaml

# بررسی وضعیت rollout
kubectl rollout status deployment/<deployment-name> -n pixelstack

# بازگشت به نسخه قبلی
kubectl rollout undo deployment/<deployment-name> -n pixelstack
\`\`\`

## 🗑️ حذف

\`\`\`bash
# حذف همه منابع
kubectl delete namespace pixelstack

# یا حذف انتخابی
kubectl delete -f k8s/
\`\`\`

⚠️ **هشدار**: حذف namespace تمام داده‌های PersistentVolumes را حفظ می‌کند (با توجه به ReclaimPolicy: Retain)

## 📝 نکات امنیتی

1. همیشه رمزهای عبور قوی استفاده کنید
2. Secrets را با استفاده از ابزارهایی مثل Sealed Secrets یا Vault مدیریت کنید
3. TLS/SSL را برای Ingress فعال کنید (استفاده از cert-manager)
4. Network Policies را برای محدود کردن ترافیک تنظیم کنید
5. RBAC را به درستی پیکربندی کنید
6. از Image Registry خصوصی استفاده کنید

## 🔐 TLS/SSL Setup

برای فعال‌سازی HTTPS با Let's Encrypt:

\`\`\`bash
# نصب cert-manager
kubectl apply -f https://github.com/cert-manager/cert-manager/releases/download/v1.13.0/cert-manager.yaml

# ساخت ClusterIssuer
kubectl apply -f k8s/50-cert-manager.yaml
\`\`\`

## 📚 منابع بیشتر

- [Kubernetes Documentation](https://kubernetes.io/docs/)
- [Traefik Documentation](https://doc.traefik.io/traefik/)
- [PostgreSQL on Kubernetes](https://www.postgresql.org/docs/)
- [Redis Sentinel](https://redis.io/topics/sentinel)

## 🆘 پشتیبانی

برای مشکلات و سوالات، لطفاً Issue ایجاد کنید.

## 📄 لایسنس

مطابق با لایسنس اصلی پروژه
