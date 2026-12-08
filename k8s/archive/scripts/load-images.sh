#!/bin/bash

echo "🚀 Loading Docker Images to Minikube..."
echo ""

# List of custom images
IMAGES=(
    "pixelstack-custom-api:latest"
    "pixelstack-strapi-enterprise:latest"
    "pixelstack-artemis-api:latest"
    "pixelstack-saleor-api:latest"
    "pixelstack-web-frontend:latest"
    "pixelstack-admin-frontend:latest"
    "pixelstack-artemis-frontend:latest"
    "pixelstack-serverfrontend:latest"
    "pixelstack/ops-center:latest"
)

echo "📋 Checking which images exist locally..."
for IMAGE in "${IMAGES[@]}"; do
    if docker images --format "{{.Repository}}:{{.Tag}}" | grep -q "^${IMAGE}$"; then
        echo "✅ Found: $IMAGE"
    else
        echo "❌ Missing: $IMAGE"
    fi
done

echo ""
echo "🔄 Loading images to minikube (this may take 2-3 minutes)..."
echo ""

for IMAGE in "${IMAGES[@]}"; do
    if docker images --format "{{.Repository}}:{{.Tag}}" | grep -q "^${IMAGE}$"; then
        echo "Loading $IMAGE..."
        minikube image load "$IMAGE"
    fi
done

echo ""
echo "✅ Images loaded! Now deploying to Kubernetes..."
echo ""

# Deploy to kubernetes
kubectl apply -f 00-namespace.yaml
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
echo "Check status with:"
echo "  kubectl get pods -n pixelstack"
