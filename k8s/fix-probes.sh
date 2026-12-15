#!/bin/bash
set -euo pipefail

echo "Optimizing probe configs..."

WORKLOADS=(
    "deployment/custom-api:60"
    "deployment/saleor-api:60"
    "deployment/saleor-worker:0"
    "deployment/strapi-enterprise:60"
    "deployment/artemis-api:45"
    "deployment/web-frontend:45"
    "deployment/admin-frontend:45"
    "deployment/artemis-frontend:30"
    "deployment/serverfrontend:45"
    "statefulset/postgres-primary:30"
    "statefulset/postgres-replica-1:30"
    "statefulset/postgres-replica-2:30"
    "statefulset/redis-master:20"
    "statefulset/redis-replica-1:20"
    "statefulset/redis-replica-2:20"
    "deployment/pgbouncer:20"
    "statefulset/minio:30"
    "deployment/prometheus:30"
    "deployment/grafana:30"
    "deployment/alertmanager:20"
)

FAILED=0

for item in "${WORKLOADS[@]}"; do
    IFS=':' read -r workload delay <<< "$item"
    
    if [ "$delay" = "0" ]; then
        echo "⏭️  Skipping $workload (worker/no probes)"
        continue
    fi

    if [ "$workload" = "statefulset/postgres-primary" ]; then
        if ! pgdata_vol_name=$(kubectl get "$workload" -n pixelstack -o jsonpath='{.spec.template.spec.containers[0].volumeMounts[?(@.mountPath=="/var/lib/postgresql/data")].name}'); then
            echo "❌ Failed to inspect $workload" >&2
            FAILED=1
            continue
        fi
        pgdata_vol_name="${pgdata_vol_name:-postgres-storage}"
        if ! pgdata_emptydir=$(kubectl get "$workload" -n pixelstack -o jsonpath="{.spec.template.spec.volumes[?(@.name==\"$pgdata_vol_name\")].emptyDir}"); then
            echo "❌ Failed to inspect $workload" >&2
            FAILED=1
            continue
        fi
        if [ -n "$pgdata_emptydir" ]; then
            echo "⚠️  Refusing to patch $workload: PGDATA volume '$pgdata_vol_name' uses emptyDir, so a RollingUpdate rollout would wipe database data." >&2
            continue
        fi
    fi
    
    echo "⚙️  Patching $workload (initialDelaySeconds: $delay)..."
    workload_failed=0
    
    # Patch readiness probe if defined
    if ! readiness_probe=$(kubectl get "$workload" -n pixelstack -o jsonpath='{.spec.template.spec.containers[0].readinessProbe}'); then
        echo "❌ Failed to inspect readinessProbe for $workload" >&2
        FAILED=1
        continue
    fi
    if [ -n "$readiness_probe" ]; then
        if ! kubectl patch "$workload" -n pixelstack --type='json' -p="[
            {\"op\": \"replace\", \"path\": \"/spec/template/spec/containers/0/readinessProbe/initialDelaySeconds\", \"value\": $delay}
        ]"; then
            echo "❌ Failed to patch readinessProbe for $workload" >&2
            FAILED=1
            workload_failed=1
        fi
    fi
    
    # Patch liveness probe if defined
    if ! liveness_probe=$(kubectl get "$workload" -n pixelstack -o jsonpath='{.spec.template.spec.containers[0].livenessProbe}'); then
        echo "❌ Failed to inspect livenessProbe for $workload" >&2
        FAILED=1
        continue
    fi
    if [ -n "$liveness_probe" ]; then
        if ! kubectl patch "$workload" -n pixelstack --type='json' -p="[
            {\"op\": \"replace\", \"path\": \"/spec/template/spec/containers/0/livenessProbe/initialDelaySeconds\", \"value\": $((delay + 30))}
        ]"; then
            echo "❌ Failed to patch livenessProbe for $workload" >&2
            FAILED=1
            workload_failed=1
        fi
    fi
    
    if [ "$workload_failed" -eq 0 ]; then
        echo "✅ $workload patched"
    fi
done

if [ "$FAILED" -ne 0 ]; then
    echo "" >&2
    echo "❌ Some workloads failed to patch." >&2
    exit 1
fi

echo ""
echo "All probe configs optimized!"
echo "New pods will start with adjusted initial delay."
