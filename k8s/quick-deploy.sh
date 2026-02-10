#!/bin/bash

echo "🚀 IgniteStack Enterprise K8s Quick Deploy"
echo "=========================================="
echo ""

# Step 1: Build images با docker-compose
echo "📦 Step 1: Building images with docker-compose..."
cd /home/matin/Desktop/dev/IgniteStack-Enterprise
docker-compose build --parallel 2>&1 | head -20

# Step 2: Load images به minikube
echo ""
echo "🔄 Step 2: Loading images to minikube..."

# Enable minikube registry addon
minikube addons enable registry 2>&1 || true

# Use minikube's docker daemon
eval $(minikube docker-env)

# لیست images که باید load بشن
IMAGES=(
  "pixelstack-custom-api:latest"
  "pixelstack-strapi-enterprise:latest"  
  "pixelstack-artemis-api:latest"
  "pixelstack-artemis-frontend:latest"
  "pixelstack-saleor-api:latest"
  "pixelstack-web-frontend:latest"
  "pixelstack-admin-frontend:latest"
  "pixelstack-serverfrontend:latest"
  "pixelstack-ops-center:latest"
)

echo "🔄 Switching to minikube docker daemon..."
for img in "${IMAGES[@]}"; do
  echo "  ↳ Loading $img..."
  docker pull $img 2>/dev/null || docker build -t $img . 2>/dev/null || echo "    ⚠️  $img not found, will use remote"
done

# Step 3: Pull standard images
echo ""
echo "📥 Step 3: Pre-pulling standard images..."
docker pull postgres:16-alpine &
docker pull redis:7.2-alpine &
docker pull traefik:v2.11 &
docker pull verdaccio/verdaccio &
docker pull jaegertracing/all-in-one:latest &
wait

echo ""
echo "✅ Images ready! Now deploying to k8s..."
echo ""

# Step 4: Deploy to k8s
cd /home/matin/Desktop/dev/IgniteStack-Enterprise/k8s
kubectl apply -f 00-namespace.yaml 2>/dev/null || kubectl create namespace pixelstack
kubectl apply -f 01-secrets.yaml
kubectl apply -f 02-configmap.yaml
kubectl apply -f 04-app-configs.yaml
kubectl apply -f 10-postgres-simple.yaml
kubectl apply -f 12-infrastructure.yaml
kubectl apply -f 13-backend-apps.yaml
kubectl apply -f 14-frontend-apps.yaml
kubectl apply -f 20-services.yaml

echo ""
echo "🎉 Deployment complete!"
echo ""
echo "📊 Check status:"
echo "   kubectl get pods -n pixelstack"
echo ""

