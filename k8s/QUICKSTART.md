# 🚀 راهنمای سریع شروع کار با Kubernetes

## قدم‌های اولیه برای تست محلی

### 1️⃣ نصب پیش‌نیازها

#### روی Ubuntu/Debian:
```bash
# نصب Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh
sudo usermod -aG docker $USER

# نصب kubectl
curl -LO "https://dl.k8s.io/release/$(curl -L -s https://dl.k8s.io/release/stable.txt)/bin/linux/amd64/kubectl"
sudo install -o root -g root -m 0755 kubectl /usr/local/bin/kubectl

# نصب Minikube
curl -LO https://storage.googleapis.com/minikube/releases/latest/minikube-linux-amd64
sudo install minikube-linux-amd64 /usr/local/bin/minikube
```

### 2️⃣ راه‌اندازی کلاستر محلی

```bash
cd k8s

# روش خودکار (پیشنهادی):
./local-setup.sh

# یا به صورت دستی با Minikube:
minikube start --cpus=4 --memory=8192 --disk-size=50g
minikube addons enable ingress
minikube addons enable metrics-server
```

### 3️⃣ تنظیم /etc/hosts

```bash
# دریافت IP کلاستر
minikube ip

# افزودن دامنه‌ها (با IP که از دستور بالا دریافت کردید)
sudo bash -c 'cat >> /etc/hosts << EOF
192.168.49.2 pixelstack.local
192.168.49.2 admin.pixelstack.local
192.168.49.2 api.pixelstack.local
192.168.49.2 cms.pixelstack.local
192.168.49.2 traefik.pixelstack.local
192.168.49.2 minio.pixelstack.local
192.168.49.2 jaeger.pixelstack.local
EOF'
```

### 4️⃣ دیپلوی پروژه

```bash
# دیپلوی کامل
./deploy.sh

# یا استفاده از Makefile
make deploy
```

### 5️⃣ بررسی وضعیت

```bash
# بررسی پادها
kubectl get pods -n pixelstack

# بررسی سرویس‌ها
kubectl get svc -n pixelstack

# بررسی ingress
kubectl get ingress -n pixelstack

# یا با Makefile
make status
```

### 6️⃣ دسترسی به برنامه‌ها

بعد از دیپلوی موفق، می‌توانید به این آدرس‌ها دسترسی داشته باشید:

- **Web Frontend**: http://pixelstack.local
- **Admin Panel**: http://admin.pixelstack.local
- **API**: http://api.pixelstack.local
- **Strapi CMS**: http://cms.pixelstack.local
- **Traefik Dashboard**: http://traefik.pixelstack.local
- **MinIO Console**: http://minio.pixelstack.local

## 🔧 دستورات مفید

### Makefile (راحت‌ترین روش)

```bash
make help              # نمایش راهنما
make status            # وضعیت کلاستر
make logs-api          # لاگ API
make logs-frontend     # لاگ Frontend
make restart           # Restart همه
make port-forward-api  # دسترسی مستقیم به API
make clean             # پاک‌سازی
```

### kubectl مستقیم

```bash
# مشاهده لاگ‌ها
kubectl logs -f deployment/custom-api -n pixelstack

# Restart یک deployment
kubectl rollout restart deployment/custom-api -n pixelstack

# Scale کردن
kubectl scale deployment/web-frontend --replicas=5 -n pixelstack

# Port forward
kubectl port-forward svc/postgres-primary 5432:5432 -n pixelstack

# دسترسی به shell پاد
kubectl exec -it <pod-name> -n pixelstack -- /bin/sh
```

## 🐛 عیب‌یابی سریع

### پاد شروع نمی‌شود؟
```bash
# بررسی وضعیت پاد
kubectl describe pod <pod-name> -n pixelstack

# مشاهده لاگ
kubectl logs <pod-name> -n pixelstack

# لاگ پاد قبلی (در صورت CrashLoopBackOff)
kubectl logs <pod-name> -n pixelstack --previous
```

### مشکل در Storage؟
```bash
# بررسی PV و PVC
kubectl get pv,pvc -n pixelstack

# Describe برای جزئیات
kubectl describe pvc <pvc-name> -n pixelstack

# برای Minikube: بررسی volumes در node
minikube ssh
ls -la /mnt/data/pixelstack/
```

### مشکل در اتصال شبکه؟
```bash
# تست DNS داخلی
kubectl run -it --rm debug --image=busybox -n pixelstack -- sh
# داخل shell:
nslookup postgres-primary
ping postgres-primary

# بررسی services
kubectl get svc -n pixelstack
kubectl describe svc postgres-primary -n pixelstack
```

### ImagePullBackOff؟
این یعنی image در رجیستری پیدا نشد. اگر از imageهای local استفاده می‌کنید:

```bash
# برای Minikube: استفاده از Docker داخلی Minikube
eval $(minikube docker-env)
docker build -t custom-api:latest ./path/to/app

# برای Kind:
kind load docker-image custom-api:latest --name pixelstack
```

## 📊 مانیتورینگ

### باز کردن Dashboard
```bash
# Minikube Dashboard
minikube dashboard

# یا Traefik Dashboard
# http://traefik.pixelstack.local
```

### مشاهده مصرف منابع
```bash
kubectl top nodes
kubectl top pods -n pixelstack

# یا
make top
```

### مشاهده Events
```bash
kubectl get events -n pixelstack --sort-by='.lastTimestamp'
make events
```

## 🔄 بروزرسانی

### تغییر ConfigMap یا Secret
```bash
# ویرایش فایل
vim 02-configmap.yaml

# Apply
kubectl apply -f 02-configmap.yaml

# Restart برای اعمال تغییرات
kubectl rollout restart deployment -n pixelstack
```

### بروزرسانی Image
```bash
# تغییر image
kubectl set image deployment/custom-api \
  custom-api=your-registry/custom-api:v2.0 \
  -n pixelstack

# بررسی وضعیت
kubectl rollout status deployment/custom-api -n pixelstack

# Rollback در صورت مشکل
kubectl rollout undo deployment/custom-api -n pixelstack
```

## 🧹 پاک‌سازی

```bash
# پاک‌سازی کامل
./cleanup.sh

# یا
make clean

# حذف کامل Minikube
minikube delete

# حذف کامل Kind
kind delete cluster --name pixelstack
```

## 💡 نکات مهم

1. **منابع محدود؟** تعداد replicas را کاهش دهید:
   ```bash
   # در فایل‌های deployment.yaml تعداد replicas را از 3 به 1 تغییر دهید
   kubectl scale deployment/web-frontend --replicas=1 -n pixelstack
   ```

2. **دیسک پر شد؟**
   ```bash
   # پاک‌سازی imageهای استفاده نشده
   docker system prune -a
   
   # افزایش فضای Minikube
   minikube delete
   minikube start --disk-size=100g
   ```

3. **پورت‌ها مشغول هستند؟**
   ```bash
   # بررسی پورت‌های در حال استفاده
   sudo lsof -i :80
   sudo lsof -i :443
   ```

4. **استفاده از imageهای local:**
   ```bash
   # برای Minikube
   eval $(minikube docker-env)
   # حالا build کنید
   docker build -t my-app:latest .
   
   # برای Kind
   docker build -t my-app:latest .
   kind load docker-image my-app:latest --name pixelstack
   ```

## 📚 منابع یادگیری

- [مستندات Kubernetes](https://kubernetes.io/docs/)
- [مستندات Minikube](https://minikube.sigs.k8s.io/docs/)
- [kubectl Cheat Sheet](https://kubernetes.io/docs/reference/kubectl/cheatsheet/)
- [Kubernetes Patterns](https://www.redhat.com/en/resources/oreilly-kubernetes-patterns-ebook)

## 🆘 دریافت کمک

اگر به مشکل برخوردید:

1. لاگ‌ها را چک کنید: `make logs`
2. Events را ببینید: `make events`
3. وضعیت پادها را بررسی کنید: `make status`
4. به مستندات مراجعه کنید: `k8s/README.md`

---

**موفق باشید! 🎉**
