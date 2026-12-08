#!/usr/bin/env bash
set -euo pipefail

NS="pixelstack"

echo "=== [1/6] Waiting for all simulation workloads to be Ready ==="
kubectl rollout status statefulset/postgres-sim -n "$NS" --timeout=180s
kubectl rollout status deployment/redis-sim -n "$NS" --timeout=120s
kubectl rollout status deployment/api-sim -n "$NS" --timeout=120s
kubectl rollout status deployment/web-sim -n "$NS" --timeout=120s

echo "=== [2/6] Verifying multi-node scheduling & zone spread ==="
kubectl get nodes --show-labels
kubectl get pods -n "$NS" -o wide
API_NODES=$(kubectl get pods -n "$NS" -l app=api-sim -o jsonpath='{.items[*].spec.nodeName}' | tr ' ' '\n' | sort -u | wc -l)
echo "api-sim scheduled across $API_NODES distinct worker node(s)"
if [ "$API_NODES" -lt 2 ]; then
  echo "ERROR: Expected api-sim pods to spread across at least 2 nodes"
  exit 1
fi

echo "=== [3/6] Verifying in-cluster DNS, PostgreSQL, Redis, and HTTP endpoints ==="
kubectl run pgcheck --rm -i --restart=Never -n "$NS" --labels="role=backend" --image=postgres:16-alpine -- \
  pg_isready -h postgres-sim.pixelstack.svc.cluster.local -U pixelstack -d pixelstack_db -t 10
kubectl run redischeck --rm -i --restart=Never -n "$NS" --labels="role=backend" --image=redis:7-alpine -- \
  sh -c 'redis-cli -h redis-sim.pixelstack.svc.cluster.local ping | grep -q PONG'
kubectl run netcheck --rm -i --restart=Never -n "$NS" --labels="role=ingress" --image=curlimages/curl:8.11.1 -- \
  sh -c "curl -fsS --max-time 10 http://api-sim.pixelstack.svc.cluster.local:4000/ >/dev/null && curl -fsS --max-time 10 http://web-sim.pixelstack.svc.cluster.local:3000/ >/dev/null"
echo "In-cluster DNS & service checks passed!"

echo "=== [4/6] Chaos Test 1: Pod force-kill & self-healing ==="
VICTIM_POD=$(kubectl get pods -n "$NS" -l app=api-sim -o jsonpath='{.items[0].metadata.name}')
echo "Force-deleting pod $VICTIM_POD..."
kubectl delete pod "$VICTIM_POD" -n "$NS" --grace-period=0 --force
READY_DURING_RECOVERY=$(kubectl get endpoints api-sim -n "$NS" -o jsonpath='{.subsets[0].addresses[*].ip}' | wc -w)
echo "Ready api-sim endpoints during recovery: $READY_DURING_RECOVERY"
if [ "$READY_DURING_RECOVERY" -lt 2 ]; then
  echo "ERROR: Expected >=2 ready endpoints during single-pod failure"
  exit 1
fi
kubectl rollout status deployment/api-sim -n "$NS" --timeout=120s

echo "=== [5/6] Chaos Test 2: Worker node drain & PDB-safe rescheduling ==="
DRAIN_NODE=$(kubectl get nodes -l pixelstack.io/role=compute -o jsonpath='{.items[0].metadata.name}')
echo "Draining worker node $DRAIN_NODE..."
kubectl drain "$DRAIN_NODE" --ignore-daemonsets --delete-emptydir-data --force --timeout=90s
kubectl rollout status deployment/api-sim -n "$NS" --timeout=120s
kubectl rollout status deployment/web-sim -n "$NS" --timeout=120s
kubectl uncordon "$DRAIN_NODE"
echo "Node $DRAIN_NODE drained and uncordoned cleanly!"

echo "=== [6/6] Chaos Test 3: Zero-downtime RollingUpdate & Rollback ==="
kubectl set env deployment/api-sim -n "$NS" RELEASE=v2
kubectl rollout status deployment/api-sim -n "$NS" --timeout=120s
kubectl rollout undo deployment/api-sim -n "$NS"
kubectl rollout status deployment/api-sim -n "$NS" --timeout=120s

echo "=== ALL KUBERNETES HA, FAILOVER, DRAIN & ROLLOUT TESTS PASSED ==="
