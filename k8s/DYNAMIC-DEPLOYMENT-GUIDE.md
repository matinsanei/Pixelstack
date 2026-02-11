# 🚀 Dynamic Kubernetes Deployment Guide

## Overview

This guide explains how to use the **dynamic Kubernetes deployment system** that makes your infrastructure **fork-friendly** and **portable**. You can now deploy to any Kubernetes cluster without manually editing YAML files!

## 🎯 What Problem Does This Solve?

### Before (The Problem)
- **Hardcoded image URLs** like `ghcr.io/matin/pixelstack/admin-frontend:latest`
- If you forked the repo, you had to manually update **20+ YAML files**
- Not portable across different container registries

### After (The Solution)
- **Dynamic placeholders** like `${IMAGE_REGISTRY}/admin-frontend:latest`
- **Fork and deploy immediately** - no manual edits needed
- Works with any container registry (ghcr.io, Docker Hub, ECR, GCR, etc.)

## 📁 What Changed?

### 1. Kubernetes Deployment YAMLs Updated
All image references now use the `${IMAGE_REGISTRY}` placeholder:

```yaml
# Before
image: pixelstack-custom-api:latest

# After
image: ${IMAGE_REGISTRY}/custom-api:latest
```

**Updated Files:**
- `k8s/13-backend-apps.yaml` - All backend service images
- `k8s/14-frontend-apps.yaml` - All frontend service images
- `k8s/12-infrastructure.yaml` - Rust gateway (ops-center)
- `k8s/14-database-init-jobs.yaml` - Database migration jobs

### 2. New Deployment Script: `k8s/deploy.sh`
A powerful bash script that:
- Replaces `${IMAGE_REGISTRY}` with your actual registry URL
- Validates environment and dependencies
- Applies manifests to your Kubernetes cluster
- Provides detailed deployment status

### 3. Updated GitHub Actions Workflow
New job: `deploy-kubernetes` that automatically:
- Builds and pushes images to `ghcr.io/${{ github.repository }}/service-name`
- Deploys to Kubernetes using the dynamic registry URL
- Verifies deployment health
- Sends notifications on success/failure

## 🚀 Usage

### Option 1: Manual Deployment (Local)

```bash
# Set your image registry
export IMAGE_REGISTRY="ghcr.io/yourusername/yourrepo"

# Navigate to k8s directory
cd k8s

# Run deployment script
./deploy.sh
```

Or pass it as an argument:

```bash
./deploy.sh ghcr.io/yourusername/yourrepo
```

### Option 2: GitHub Actions (Automatic)

The workflow automatically deploys when you push to `main` or `develop` branches:

```yaml
# In .github/workflows/ignitestack-ci-cd.yml
deploy-kubernetes:
  env:
    IMAGE_REGISTRY: ${{ env.REGISTRY }}/${{ github.repository }}
  run: |
    cd k8s
    ./deploy.sh "${IMAGE_REGISTRY}"
```

**Image URLs will automatically be:**
- `ghcr.io/yourusername/yourrepo/custom-api:latest`
- `ghcr.io/yourusername/yourrepo/web-frontend:latest`
- `ghcr.io/yourusername/yourrepo/admin-frontend:latest`
- etc.

## 🔧 Configuration

### Required Secrets for GitHub Actions

Add these to your GitHub repository secrets:

```
KUBECONFIG          # Base64-encoded kubeconfig file
SSH_PRIVATE_KEY     # SSH key for server access (for docker deployment)
SSH_USER            # SSH username
SLACK_WEBHOOK_URL   # (Optional) For deployment notifications
```

### Setting up KUBECONFIG Secret

```bash
# Encode your kubeconfig
cat ~/.kube/config | base64 -w 0

# Add the output to GitHub Secrets as KUBECONFIG
```

## 📋 Service Mapping

The deployment script handles these services:

| Service Name | Image Name | Port |
|-------------|------------|------|
| Custom API | `custom-api` | 3000 |
| Strapi CMS | `strapi` | 1337 |
| Artemis API | `artemis-api` | 3100 |
| Saleor API | `saleor` | 8000 |
| Web Frontend | `web-frontend` | 3000 |
| Admin Frontend | `admin-frontend` | 5173 |
| Artemis Frontend | `artemis-frontend` | 5174 |
| Server Frontend | `serverfrontend` | 3000 |
| Rust Gateway | `rust-gateway` | 10101 |

## 🌊 Workflow Overview

```
┌─────────────────┐
│  Code Push      │
│  (main/develop) │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Build Images    │
│ Push to GHCR    │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Run deploy.sh   │
│ Replace ${VAR}  │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ kubectl apply   │
│ Verify Status   │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ ✅ Deployed!    │
└─────────────────┘
```

## 🔀 Fork-Friendly Deployment

### For Someone Forking This Repo

1. **Fork the repository** on GitHub

2. **No YAML changes needed!** All image references are already dynamic

3. **Configure GitHub Secrets:**
   - Add your `KUBECONFIG`
   - Add other required secrets

4. **Push to `main` or `develop` branch**

5. **Images are automatically built and pushed to:**
   ```
   ghcr.io/your-username/your-fork-name/service-name:latest
   ```

6. **Kubernetes deployment uses those images automatically!**

## 🛠️ Advanced Usage

### Deploy with Custom Tag

Modify the `IMAGE_REGISTRY` to include a tag:

```bash
./deploy.sh ghcr.io/username/repo:v1.2.3
```

### Deploy to Different Namespace

Edit the script or manifests to change the namespace:

```bash
# In deploy.sh, you can add:
kubectl apply -f processed_manifest.yaml -n your-namespace
```

### Deploy Specific Services Only

Modify the `MANIFEST_FILES` array in `deploy.sh`:

```bash
MANIFEST_FILES=(
    "00-namespace.yaml"
    "01-secrets.yaml"
    "13-backend-apps.yaml"  # Only backend
)
```

## 🔍 Troubleshooting

### Issue: `envsubst: command not found`

**Solution:**
```bash
# Ubuntu/Debian
sudo apt-get install gettext-base

# macOS
brew install gettext

# RHEL/CentOS
sudo yum install gettext
```

### Issue: Images not pulling

**Solution:** Ensure your Kubernetes cluster has access to your registry:

```bash
# Create image pull secret
kubectl create secret docker-registry ghcr-secret \
  --docker-server=ghcr.io \
  --docker-username=your-username \
  --docker-password=your-pat \
  --docker-email=your-email \
  -n pixelstack
```

Then add to your deployments:

```yaml
spec:
  imagePullSecrets:
  - name: ghcr-secret
```

### Issue: Deployment stuck in "Pending"

**Check:**
```bash
# View pod events
kubectl describe pod <pod-name> -n pixelstack

# Check resource availability
kubectl top nodes
kubectl get pv,pvc -n pixelstack
```

## 📊 Monitoring Deployment

```bash
# Watch deployment progress
kubectl rollout status deployment/custom-api -n pixelstack

# View all pods
kubectl get pods -n pixelstack -w

# View pod logs
kubectl logs -f deployment/custom-api -n pixelstack

# View all services
kubectl get svc -n pixelstack

# View ingress (if configured)
kubectl get ingress -n pixelstack
```

## 🎯 Benefits

✅ **Fork-friendly** - No manual YAML edits needed  
✅ **Portable** - Works with any container registry  
✅ **Automated** - GitHub Actions handles everything  
✅ **Maintainable** - Single source of truth for image registry  
✅ **Flexible** - Easy to test with different registries  

## 📝 Notes

- The script creates temporary files in `.deploy-temp/` directory
- Original YAML files are never modified
- The deployment script validates `kubectl` and `envsubst` availability
- Deployment order is important (namespace → secrets → apps)

## 🔗 Related Files

- [k8s/deploy.sh](./deploy.sh) - Main deployment script
- [.github/workflows/ignitestack-ci-cd.yml](../.github/workflows/ignitestack-ci-cd.yml) - CI/CD workflow
- [k8s/13-backend-apps.yaml](./13-backend-apps.yaml) - Backend deployments
- [k8s/14-frontend-apps.yaml](./14-frontend-apps.yaml) - Frontend deployments

## 🆘 Support

If you encounter issues:

1. Check the deployment logs: `kubectl logs -n pixelstack <pod-name>`
2. Verify image exists: `docker pull ${IMAGE_REGISTRY}/service-name:latest`
3. Check GitHub Actions logs for build failures
4. Ensure all secrets are properly configured

---

**Made with ❤️ for PixelStack Enterprise**
