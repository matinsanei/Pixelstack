# Example: Deploying a Forked Repository

This example shows exactly what happens when someone forks this repository.

## Scenario
- **Original repo**: `github.com/matin/IgniteStack-Enterprise`
- **Your fork**: `github.com/alice/my-awesome-stack`

## What Happens Automatically

### 1. GitHub Actions Builds Images

When you push to `main` or `develop`, the workflow builds images and pushes them to:

```
ghcr.io/alice/my-awesome-stack/custom-api:latest
ghcr.io/alice/my-awesome-stack/web-frontend:latest
ghcr.io/alice/my-awesome-stack/admin-frontend:latest
ghcr.io/alice/my-awesome-stack/strapi:latest
ghcr.io/alice/my-awesome-stack/artemis-api:latest
ghcr.io/alice/my-awesome-stack/artemis-frontend:latest
ghcr.io/alice/my-awesome-stack/serverfrontend:latest
ghcr.io/alice/my-awesome-stack/saleor:latest
ghcr.io/alice/my-awesome-stack/rust-gateway:latest
```

### 2. Deploy Script Processes YAMLs

The `deploy.sh` script reads this YAML:

```yaml
# 13-backend-apps.yaml (ORIGINAL - with placeholder)
containers:
- name: custom-api
  image: ${IMAGE_REGISTRY}/custom-api:latest
  imagePullPolicy: IfNotPresent
```

And generates this (in `.deploy-temp/`):

```yaml
# 13-backend-apps.yaml (PROCESSED - with actual URL)
containers:
- name: custom-api
  image: ghcr.io/alice/my-awesome-stack/custom-api:latest
  imagePullPolicy: IfNotPresent
```

### 3. Kubernetes Pulls Your Images

```bash
$ kubectl get pods -n pixelstack
NAME                           READY   STATUS    RESTARTS   AGE
custom-api-7d8f9b5c4d-x9k2m   1/1     Running   0          2m
web-frontend-6b7c8d9e5f-a1b2  1/1     Running   0          2m
admin-frontend-5a6b7c8d9e-c3  1/1     Running   0          2m
```

Each pod is running **YOUR** images from **YOUR** registry!

## Manual Testing

### Test 1: Dry Run (See What Would Be Deployed)

```bash
cd k8s
export IMAGE_REGISTRY="ghcr.io/alice/my-awesome-stack"
envsubst < 13-backend-apps.yaml | grep "image:" | head -5
```

Output:
```
        image: ghcr.io/alice/my-awesome-stack/custom-api:latest
        image: ghcr.io/alice/my-awesome-stack/strapi:latest
        image: ghcr.io/alice/my-awesome-stack/artemis-api:latest
        image: ghcr.io/alice/my-awesome-stack/saleor:latest
```

### Test 2: Deploy to Your Cluster

```bash
cd k8s
./deploy.sh ghcr.io/alice/my-awesome-stack
```

Output:
```
════════════════════════════════════════════════════
   🚀 PixelStack Kubernetes Deployment
════════════════════════════════════════════════════
ℹ Image Registry: ghcr.io/alice/my-awesome-stack
ℹ Kubernetes Context: my-k8s-cluster
ℹ Processing 21 manifest files...

ℹ Processing 00-namespace.yaml...
✔ ✓ 00-namespace.yaml
ℹ Processing 13-backend-apps.yaml...
✔ ✓ 13-backend-apps.yaml
...
════════════════════════════════════════════════════
   🚀 Applying Manifests to Cluster
════════════════════════════════════════════════════
ℹ Applying 00-namespace.yaml...
✔ ✓ 00-namespace.yaml applied successfully
...
════════════════════════════════════════════════════
   🚀 Deployment Summary
════════════════════════════════════════════════════
✔ Deployment process completed!
```

### Test 3: Verify Your Images Are Running

```bash
kubectl describe pod custom-api-xxx -n pixelstack | grep Image:
```

Output:
```
    Image:         ghcr.io/alice/my-awesome-stack/custom-api:latest
    Image ID:      ghcr.io/alice/my-awesome-stack/custom-api@sha256:abc123...
```

## Switching Registries

### Use Docker Hub Instead of GHCR

```bash
# Build and push to Docker Hub
docker build -t alice/custom-api:latest ./platform/apps/api
docker push alice/custom-api:latest

# Deploy using Docker Hub
./deploy.sh alice
```

The script will use: `alice/custom-api:latest`

### Use AWS ECR

```bash
# Login to ECR
aws ecr get-login-password --region us-east-1 | docker login --username AWS --password-stdin 123456789012.dkr.ecr.us-east-1.amazonaws.com

# Deploy using ECR
./deploy.sh 123456789012.dkr.ecr.us-east-1.amazonaws.com/pixelstack
```

The script will use: `123456789012.dkr.ecr.us-east-1.amazonaws.com/pixelstack/custom-api:latest`

### Use Google Container Registry (GCR)

```bash
./deploy.sh gcr.io/my-project-id/pixelstack
```

The script will use: `gcr.io/my-project-id/pixelstack/custom-api:latest`

## Complete Fork Example

### Step-by-Step: Alice Forks the Repo

1. **Alice forks on GitHub**
   ```
   Original: github.com/matin/IgniteStack-Enterprise
   Fork:     github.com/alice/my-awesome-stack
   ```

2. **Alice clones her fork**
   ```bash
   git clone https://github.com/alice/my-awesome-stack.git
   cd my-awesome-stack
   ```

3. **Alice configures GitHub secrets**
   - Goes to Settings → Secrets and variables → Actions
   - Adds `KUBECONFIG` (base64 encoded)

4. **Alice makes a small change and pushes**
   ```bash
   echo "# Alice's Version" >> README.md
   git add README.md
   git commit -m "Personalized README"
   git push origin main
   ```

5. **GitHub Actions automatically:**
   - Builds all Docker images
   - Tags them as: `ghcr.io/alice/my-awesome-stack/service-name:latest`
   - Pushes to Alice's GitHub Container Registry
   - Runs `deploy.sh` with `IMAGE_REGISTRY=ghcr.io/alice/my-awesome-stack`
   - Deploys to Alice's Kubernetes cluster

6. **Result:**
   ```bash
   $ kubectl get deployments -n pixelstack
   NAME               READY   UP-TO-DATE   AVAILABLE   AGE
   custom-api         1/1     1            1           5m
   web-frontend       1/1     1            1           5m
   admin-frontend     1/1     1            1           5m
   strapi-enterprise  1/1     1            1           5m
   artemis-api        1/1     1            1           5m
   ```

   All running Alice's custom builds from her registry!

## Benefits Demonstrated

✅ **No YAML edits** - Alice never touched a deployment file  
✅ **Automatic registry detection** - Used `github.repository` variable  
✅ **Fork-friendly** - Works immediately after forking  
✅ **Portable** - Can switch registries anytime  
✅ **Maintainable** - One variable controls all images  

## Comparison

### Old Way (Hardcoded)
```yaml
image: ghcr.io/matin/pixelstack/custom-api:latest
```
❌ Alice must find and replace in 20+ files  
❌ Easy to miss files  
❌ Hard to switch registries  
❌ Not fork-friendly  

### New Way (Dynamic)
```yaml
image: ${IMAGE_REGISTRY}/custom-api:latest
```
✅ Alice changes nothing  
✅ One variable controls everything  
✅ Easy to switch registries  
✅ Fork-friendly  

---

**This is the power of dynamic deployment! 🚀**
