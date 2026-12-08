# 🚀 Using Docker Images in Kubernetes

## Enterprise Method: Using Existing Docker Images

### ✅ Advantages:
- No need to re-download from internet
- High speed (10x faster)
- Use images that were previously built with docker-compose

---

## 🎯 Method 1: Using Minikube's Docker Daemon (Recommended)

```bash
# Switch to minikube's docker
eval $(minikube docker-env)

# Now every docker command you run executes inside minikube!
# If you previously built images:
cd /home/matin/Desktop/dev/IgniteStack-Enterprise
docker-compose build

# Or if you have images:
docker images | grep pixelstack
```

### After build, deploy directly:
```bash
cd k8s
kubectl apply -f 00-namespace.yaml
kubectl apply -f 01-secrets.yaml
kubectl apply -f 02-configmap.yaml
kubectl apply -f 04-app-configs.yaml
kubectl apply -f 10-postgres-simple.yaml
kubectl apply -f 12-infrastructure.yaml
kubectl apply -f 13-backend-apps.yaml
kubectl apply -f 14-frontend-apps.yaml
kubectl apply -f 20-services.yaml
```

---

## 🎯 Method 2: Loading Images from Docker Host

```bash
# If you have images in regular docker:
minikube image load pixelstack-custom-api:latest
minikube image load pixelstack-strapi-enterprise:latest
minikube image load pixelstack-artemis-api:latest
# ... other images
```

---

## 🎯 Method 3: Using Ready Script (Easiest)

```bash
./quick-deploy.sh
```

This script:
1. Builds images
2. Transfers to minikube
3. Deploys everything

---

## 📊 Speed Comparison:

| Method | First Deploy Time | Subsequent Deploy Time |
|--------|-------------------|-----------------------|
| Pull from Internet | 10-30 minutes | 5-10 minutes |
| **Minikube Docker Daemon** | **2-3 minutes** | **30 seconds** |
| Load Images | 3-5 minutes | 1-2 minutes |

---

## 💡 Production Recommendations:

1. **Development**: Use Minikube Docker Daemon
2. **Staging**: Use Local Registry
3. **Production**: Use Private Container Registry (Harbor, ECR, GCR)

