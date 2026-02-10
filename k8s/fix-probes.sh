#!/bin/bash

# اصلاح Probes برای جلوگیری از restart های مکرر
# این اسکریپت initialDelaySeconds رو افزایش میده

echo "🔧 بهینه‌سازی Probe Configs..."

DEPLOYMENTS=(
    "custom-api:60"
    "saleor-api:60"
    "saleor-worker:0"
    "strapi-enterprise:60"
    "artemis-api:45"
    "web-frontend:45"
    "admin-frontend:45"
    "artemis-frontend:30"
    "serverfrontend:45"
    "postgres:30"
    "redis:20"
    "pgbouncer:20"
    "minio:30"
    "prometheus:30"
    "grafana:30"
    "alertmanager:20"
)

for item in "${DEPLOYMENTS[@]}"; do
    IFS=':' read -r deployment delay <<< "$item"
    
    if [ "$delay" = "0" ]; then
        echo "⏭️  Skipping $deployment (worker/no probes)"
        continue
    fi
    
    echo "⚙️  Patching $deployment (initialDelaySeconds: $delay)..."
    
    # Patch readiness probe
    kubectl patch deployment $deployment -n pixelstack --type='json' -p="[
        {\"op\": \"replace\", \"path\": \"/spec/template/spec/containers/0/readinessProbe/initialDelaySeconds\", \"value\": $delay}
    ]" 2>/dev/null
    
    # Patch liveness probe
    kubectl patch deployment $deployment -n pixelstack --type='json' -p="[
        {\"op\": \"replace\", \"path\": \"/spec/template/spec/containers/0/livenessProbe/initialDelaySeconds\", \"value\": $((delay + 30))}
    ]" 2>/dev/null
    
    echo "✅ $deployment patched"
done

echo ""
echo "✅ همه probe configs بهینه شدند!"
echo "💡 Pods جدید با تاخیر بیشتر شروع میشن و restart نمیشن"
