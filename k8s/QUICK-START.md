# 🚀 Quick Start - Dynamic Kubernetes Deployment

## For First-Time Users

### 1. Fork This Repository
Click "Fork" on GitHub

### 2. Set Up GitHub Secrets
Go to: Settings → Secrets and variables → Actions → New repository secret

Add:
```
KUBECONFIG          # Your cluster config (base64 encoded)
```

To encode your kubeconfig:
```bash
cat ~/.kube/config | base64 -w 0
```

### 3. Push to `main` or `develop` Branch
```bash
git push origin main
```

That's it! GitHub Actions will:
- ✅ Build all Docker images
- ✅ Push to `ghcr.io/your-username/your-repo/service:latest`
- ✅ Deploy to your Kubernetes cluster
- ✅ Verify deployment health

---

## Manual Deployment

### Prerequisites
- `kubectl` installed and configured
- `envsubst` installed (part of `gettext` package)
- Kubernetes cluster access

### Deploy Command
```bash
cd k8s
export IMAGE_REGISTRY="ghcr.io/your-username/your-repo"
./deploy.sh
```

Or:
```bash
./deploy.sh ghcr.io/your-username/your-repo
```

---

## Quick Commands

### Check Deployment Status
```bash
kubectl get pods -n pixelstack
```

### Watch Pods Start
```bash
kubectl get pods -n pixelstack -w
```

### Check Logs
```bash
kubectl logs -f deployment/custom-api -n pixelstack
```

### Check Services
```bash
kubectl get svc -n pixelstack
```

### Restart a Deployment
```bash
kubectl rollout restart deployment/custom-api -n pixelstack
```

---

## Service URLs (After Deployment)

If you have ingress configured:
- **Web Frontend**: `http://your-domain.com`
- **Admin Frontend**: `http://your-domain.com/admin`
- **Custom API**: `http://your-domain.com/api`
- **Strapi CMS**: `http://your-domain.com/strapi`
- **Saleor API**: `http://your-domain.com/graphql`

Or use port-forward for local access:
```bash
kubectl port-forward -n pixelstack svc/web-frontend 3000:3000
kubectl port-forward -n pixelstack svc/custom-api 3001:3000
kubectl port-forward -n pixelstack svc/strapi-enterprise 1337:1337
```

---

## Troubleshooting Quick Fixes

### Pods not starting?
```bash
kubectl describe pod <pod-name> -n pixelstack
```

### Image pull errors?
```bash
# Create image pull secret
kubectl create secret docker-registry ghcr-secret \
  --docker-server=ghcr.io \
  --docker-username=YOUR_USERNAME \
  --docker-password=YOUR_GITHUB_PAT \
  --docker-email=YOUR_EMAIL \
  -n pixelstack
```

### Service not accessible?
```bash
kubectl get svc -n pixelstack
kubectl get ingress -n pixelstack
```

---

## Architecture at a Glance

```
┌───────────────┐
│  Your GitHub  │
│  Repository   │
└───────┬───────┘
        │
        ▼
┌───────────────┐
│ GitHub Actions│
│ Builds Images │
└───────┬───────┘
        │
        ▼
┌───────────────┐
│  ghcr.io      │
│ Image Registry│
└───────┬───────┘
        │
        ▼
┌───────────────┐
│  deploy.sh    │
│ Replaces Vars │
└───────┬───────┘
        │
        ▼
┌───────────────┐
│  Kubernetes   │
│  Cluster      │
└───────────────┘
```

---

## Image Naming Convention

All images follow this pattern:
```
${IMAGE_REGISTRY}/service-name:tag
```

Examples:
- `ghcr.io/your-username/your-repo/custom-api:latest`
- `ghcr.io/your-username/your-repo/web-frontend:latest`
- `ghcr.io/your-username/your-repo/strapi:latest`

---

## What Gets Deployed?

### Backend Services (9 services)
- Custom API
- Strapi CMS
- Artemis API
- Saleor API
- Saleor Worker (Celery)
- Postgres (with replicas)
- Redis (master/replica)
- PgBouncer (connection pooler)
- Rust Gateway

### Frontend Services (4 services)
- Web Frontend (Next.js)
- Admin Frontend (React)
- Artemis Frontend (Electron)
- Server Frontend
- Saleor Dashboard

### Infrastructure
- MinIO (object storage)
- Monitoring stack (Grafana, Prometheus)
- Redis Commander
- PgAdmin
- Ingress controller

---

**For detailed documentation, see:** [DYNAMIC-DEPLOYMENT-GUIDE.md](./DYNAMIC-DEPLOYMENT-GUIDE.md)
