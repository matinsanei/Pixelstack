# PixelStack Kubernetes CLI - Comprehensive Guide

## 🎯 Introduction

**PixelStack Kubernetes CLI** is an advanced enterprise system for deploying the PixelStack platform on Kubernetes, designed with the following capabilities:

✅ **Automatic Image Validation** - Check image existence before deployment  
✅ **Smart Image Building** - Automatic build from docker-compose.yml  
✅ **Multi-Environment Management** - Support for dev, staging, production  
✅ **Advanced Security** - Automatic Secrets management and strong password generation  
✅ **Smart Rollback** - Quick rollback to previous version  
✅ **Health Monitoring** - Continuous service health checks  
✅ **Parallel Building** - Simultaneous build of multiple images for high speed  

## 📦 File Structure

```
k8s/
├── pixelstack-k8s.sh          # Main CLI (entry point)
├── lib/
│   ├── image-manager.sh       # Docker image management
│   └── config-manager.sh      # Environment and configuration management
├── config/
│   └── environments/          # .env files for each environment
│       ├── development.env
│       ├── staging.env
│       └── production.env
├── logs/
│   └── builds/                # Image build logs
├── backups/                   # Automatic backups
└── [yaml files...]            # Kubernetes files
```

## 🚀 Quick Installation

### Step 1: Download and Install

```bash
cd /home/matin/Desktop/dev/IgniteStack-Enterprise/k8s

# Grant execution permissions to files
chmod +x pixelstack-k8s.sh
chmod +x lib/image-manager.sh
chmod +x lib/config-manager.sh

# (Optional) Add to PATH
sudo ln -s "$(pwd)/pixelstack-k8s.sh" /usr/local/bin/pixelstack
```

### Step 2: Check Prerequisites

```bash
# Check installation of required tools
./pixelstack-k8s.sh check

# Expected output:
# ✓ kubectl is installed
# ✓ docker is installed
# ✓ docker-compose is installed
# ✓ Connection to Kubernetes cluster is established
```

## 💡 Quick Usage

### Complete Deployment with One Command

```bash
# Complete deployment with automatic image building
./pixelstack-k8s.sh deploy

# This command in order:
# 1. Checks prerequisites
# 2. Validates and builds images (from docker-compose.yml)
# 3. Transfers images to Kubernetes
# 4. Creates Secrets and ConfigMaps
# 5. Deploys all services
# 6. Shows status summary
```

### Dry Run Test Without Changes

```bash
DRY_RUN=true ./pixelstack-k8s.sh deploy
```

## 📋 Main Commands

### 1. Image Management

#### Check and Validate Images

```bash
# Only check (without building)
AUTO_BUILD_IMAGES=false ./pixelstack-k8s.sh validate

# Check and auto-build if missing
./pixelstack-k8s.sh validate
```

#### Manual Image Building

```bash
# Build all images
./lib/image-manager.sh build

# Force rebuild
./lib/image-manager.sh force-build

# Build specific images
./lib/image-manager.sh build custom-api strapi-enterprise web-frontend
```

#### Transfer to Registry

```bash
# Push to private registry
REGISTRY="registry.example.com" ./lib/image-manager.sh push

# Load in local cluster (minikube/kind)
CLUSTER_TYPE=kind ./lib/image-manager.sh load
```

### 2. Configuration and Secrets Management

#### Create Environment File

```bash
# Create .env for development
./lib/config-manager.sh create development

# Create .env for production
./lib/config-manager.sh create production

# Files are created in this path:
# k8s/config/environments/[environment].env
```

#### Validate Configurations

```bash
# Check configuration validity
./lib/config-manager.sh validate production

# Output:
# ✓ All required variables are present
# ✓ Passwords are sufficiently strong
# ✓ Configuration is valid
```

#### Create Kubernetes Secrets

```bash
# Auto-create Secrets from .env
./lib/config-manager.sh secrets production pixelstack

# This command:
# - Reads Secrets from .env file
# - Creates Kubernetes Secret
# - Creates ConfigMap for public variables
```

### 3. Deployment and Management

#### Complete Deployment

```bash
# Deploy in development environment
ENVIRONMENT=development ./pixelstack-k8s.sh deploy

# Deploy in production environment
ENVIRONMENT=production ./pixelstack-k8s.sh deploy

# Deploy with custom namespace
NAMESPACE=my-app ./pixelstack-k8s.sh deploy
```

#### Upgrade

```bash
# Upgrade without rebuilding images
AUTO_BUILD_IMAGES=false ./pixelstack-k8s.sh upgrade

# Upgrade with rebuild
./pixelstack-k8s.sh upgrade
```

#### Rollback

```bash
# Rollback all Deployments
./pixelstack-k8s.sh rollback

# Rollback specific service
./pixelstack-k8s.sh rollback deployment web-frontend
```

### 4. Monitoring and Troubleshooting

#### Health Check

```bash
# Complete health check
./pixelstack-k8s.sh health

# Show status and summary
./pixelstack-k8s.sh status
```

#### View Logs

```bash
# List Pods
kubectl get pods -n pixelstack

# View log of a Pod
./pixelstack-k8s.sh logs web-frontend-6d4f5b8c9d-abcde

# View live log (follow)
./pixelstack-k8s.sh logs web-frontend-6d4f5b8c9d-abcde true
```

#### Execute Shell in Pod

```bash
./pixelstack-k8s.sh shell web-frontend-6d4f5b8c9d-abcde
```

### 5. Cleanup

```bash
# Complete removal (with confirmation)
./pixelstack-k8s.sh cleanup
```

## ⚙️ Advanced Settings

### Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `NAMESPACE` | `pixelstack` | Target namespace in Kubernetes |
| `ENVIRONMENT` | `production` | Runtime environment (dev/staging/production) |
| `DRY_RUN` | `false` | Test run without actual changes |
| `AUTO_BUILD_IMAGES` | `true` | Auto-build images if missing |
| `REGISTRY` | - | Docker Registry address (optional) |
| `CLUSTER_TYPE` | `auto` | Cluster type (auto/kind/minikube/k3d) |
| `VERBOSE` | `false` | Show detailed logs |
| `SKIP_VALIDATION` | `false` | Skip image validation |
| `MAX_PARALLEL_BUILDS` | `3` | Number of parallel builds |
| `BUILD_TIMEOUT` | `900` | Build timeout (seconds) |

### Practical Examples

#### Quick Deployment in Development Environment

```bash
ENVIRONMENT=development \
CLUSTER_TYPE=kind \
AUTO_BUILD_IMAGES=true \
VERBOSE=true \
./pixelstack-k8s.sh deploy
```

#### Production Deployment with Registry

```bash
ENVIRONMENT=production \
REGISTRY="registry.pixelstack.com" \
NAMESPACE=pixelstack-prod \
./pixelstack-k8s.sh deploy
```

#### Test Deployment Without Changes

```bash
DRY_RUN=true \
VERBOSE=true \
./pixelstack-k8s.sh deploy
```

## 🏗️ Image Building System Architecture

### Build Flowchart

```
┌─────────────────────────────────────────┐
│   Start: Validate & Build Images        │
└────────────────┬────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────┐
│   Extract services from docker-compose   │
└────────────────┬────────────────────────┘
                 │
                 ▼
        ┌────────┴────────┐
        │  For each service│
        └────────┬────────┘
                 │
                 ▼
┌─────────────────────────────────────────┐
│       Get image info and build          │
│  (image name, context, dockerfile)      │
└────────────────┬────────────────────────┘
                 │
                 ▼
         ┌───────┴────────┐
         │  Image exists? │
         └───────┬────────┘
          Yes ◄──┤  ► No
           │     │
           │     ▼
           │  ┌─────────────────────┐
           │  │   Need to build?    │
           │  └──────┬──────────────┘
           │    No   │  Yes
           │    │    │
           │    │    ▼
           │    │  ┌──────────────────────┐
           │    │  │  Add to build queue  │
           │    │  └──────┬───────────────┘
           │    │         │
           └────┴─────────┘
                 │
                 ▼
┌─────────────────────────────────────────┐
│   Parallel Build (MAX_PARALLEL_BUILDS) │
│   - BuildKit enabled                    │
│   - Layer caching                       │
│   - Progress tracking                   │
└────────────────┬────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────┐
│        Results summary + logs           │
│   ✓ Successful    ✗ Failed              │
└─────────────────────────────────────────┘
```

### Build Features

1. **Parallel Building**: Simultaneous build of multiple images to reduce time
2. **BuildKit**: Use Docker BuildKit for better caching
3. **Smart Caching**: Reuse previous layers
4. **Timeout Management**: Manage timeout to prevent stuck builds
5. **Detailed Logging**: Comprehensive logs for each build in separate file
6. **Error Recovery**: Continue build if one image fails

## 🔐 Security

### Automatic Secrets Generation

The system automatically generates strong passwords:

```bash
# Generate 32-character password
openssl rand -base64 48 | tr -dc 'a-zA-Z0-9!@#$%^&*()_+' | head -c32

# Generate Secret Key (64-character hex)
openssl rand -hex 32
```

### Security Check

```bash
# Check password strength
./lib/config-manager.sh validate production

# Output:
# ✓ All passwords are at least 16 characters
# ✓ No default values used
# ✗ Recommendation: Make PostgreSQL password longer
```

### Best Practices

1. **Never commit .env files**
   ```bash
   # Add to .gitignore
   echo "k8s/config/environments/*.env" >> .gitignore
   ```

2. **Use Kubernetes Secrets**
   ```bash
   # Instead of hardcoding in YAML
   ./lib/config-manager.sh secrets production
   ```

3. **Periodic Secrets Rotation**
   ```bash
   # Recreate with new passwords
   ./lib/config-manager.sh create production
   ./lib/config-manager.sh secrets production
   ```

## 📊 Monitoring and Logs

### Build Logs

```bash
# Logs path
ls k8s/logs/builds/

# Sample log file:
# custom-api-20260210-143052.log
# strapi-enterprise-20260210-143055.log
# web-frontend-20260210-143058.log

# View latest log
tail -f k8s/logs/builds/*.log
```

### State Management

The system saves deployment state:

```bash
# View current state
cat k8s/.deployment-state.json

# Sample output:
{
  "state": "completed",
  "timestamp": "2026-02-10T14:35:22Z",
  "namespace": "pixelstack",
  "environment": "production",
  "details": ""
}
```

## 🚨 Troubleshooting

### Common Issues and Solutions

#### 1. Image Not Building

```bash
# Enable detailed logs
DEBUG=true VERBOSE=true ./lib/image-manager.sh build

# Check build log
tail -100 k8s/logs/builds/[service-name]-*.log
```

#### 2. Cluster Connection Error

```bash
# Check context
kubectl config current-context

# Change context
kubectl config use-context [context-name]

# Check access
kubectl cluster-info
kubectl get nodes
```

#### 3. Secret Not Created

```bash
# Check .env file
cat k8s/config/environments/production.env

# Validate
./lib/config-manager.sh validate production

# Manual creation
kubectl create secret generic pixelstack-secrets \
  --from-env-file=k8s/config/environments/production.env \
  -n pixelstack
```

#### 4. Pod in CrashLoopBackOff State

```bash
# Check status
kubectl get pods -n pixelstack

# View logs
kubectl logs [pod-name] -n pixelstack --previous

# View events
kubectl describe pod [pod-name] -n pixelstack
```

## 📚 Resources and Documentation

### Related Files

- [KUBERNETES-READY.md](../KUBERNETES-READY.md) - Architecture information
- [PROJECT-EXECUTION-PLAN.md](../PROJECT-EXECUTION-PLAN.md) - Execution plan
- [README.md](../README.md) - Main project documentation

### Useful Links

- [Kubernetes Documentation](https://kubernetes.io/docs/)
- [Docker BuildKit](https://docs.docker.com/build/buildkit/)
- [Docker Compose Specification](https://docs.docker.com/compose/compose-file/)

## 🎓 Step-by-Step Tutorial

### Scenario 1: First Deployment

```bash
# 1. Check prerequisites
./pixelstack-k8s.sh check

# 2. Create configuration file
./lib/config-manager.sh create development

# 3. Deploy
ENVIRONMENT=development ./pixelstack-k8s.sh deploy

# 4. Check status
./pixelstack-k8s.sh status

# 5. Access services
kubectl port-forward -n pixelstack svc/web-frontend 3000:3000
```

### Scenario 2: Migration to Production

```bash
# 1. Create production settings
./lib/config-manager.sh create production

# 2. Edit .env (replace with real values)
nano k8s/config/environments/production.env

# 3. Validate
./lib/config-manager.sh validate production

# 4. Build images
AUTO_BUILD_IMAGES=true ./pixelstack-k8s.sh validate

# 5. Push to Registry
REGISTRY="registry.production.com" ./lib/image-manager.sh push

# 6. Deploy
ENVIRONMENT=production \
NAMESPACE=pixelstack-prod \
REGISTRY="registry.production.com" \
./pixelstack-k8s.sh deploy

# 7. Monitor
watch -n 2 kubectl get pods -n pixelstack-prod
```

### Scenario 3: Update One Service

```bash
# 1. Change code

# 2. Rebuild only one service
./lib/image-manager.sh force-build web-frontend

# 3. Update in Kubernetes
kubectl rollout restart deployment/web-frontend -n pixelstack

# 4. Check rollout
kubectl rollout status deployment/web-frontend -n pixelstack

# 5. If problem: Rollback
./pixelstack-k8s.sh rollback deployment web-frontend
```

## 🌟 Advanced Features

### 1. Build Cache Management

```bash
# Clear Docker cache
docker builder prune -a

# View used space
docker system df
```

### 2. Multi-Architecture Builds

```bash
# Enable buildx
docker buildx create --use

# Build for multiple architectures
docker buildx build --platform linux/amd64,linux/arm64 -t myimage:latest .
```

### 3. CI/CD Integration

```yaml
# Sample GitHub Actions
name: Deploy to Kubernetes

on:
  push:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      
      - name: Deploy
        env:
          KUBECONFIG: ${{ secrets.KUBECONFIG }}
          ENVIRONMENT: production
        run: |
          ./k8s/pixelstack-k8s.sh deploy
```

## 💬 Support

If you encounter a problem:

1. Collect relevant logs
2. Create an issue on GitHub
3. Provide environment information:
   - Kubernetes version
   - Docker version
   - Operating system
   - Exact error

---

**Version:** 2.0.0  
**Update Date:** 2026-02-10  
**Creator:** PixelStack Team