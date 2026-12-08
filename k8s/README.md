# PixelStack Kubernetes Deployment

This directory contains the Kubernetes manifests for deploying the PixelStack / Artemify platform.

## Manifests Overview
- `00-namespace.yaml` — `pixelstack` namespace
- `01-secrets.yaml` — Template Secret manifest (replace `CHANGE_ME_*` before production use)
- `02-configmap.yaml` — Shared non-sensitive configuration
- `03-storage.yaml` — StorageClass and PersistentVolumeClaims
- `04-postgres-cluster.yaml` — PostgreSQL StatefulSet / cluster
- `05-redis-cluster.yaml` — Redis StatefulSet / cluster
- `50-network-policies.yaml` — Pod-level NetworkPolicies
- `51-cert-manager.yaml` — TLS ClusterIssuer configuration

## Local Multi-Node Cluster Simulation (Kind)

You can simulate a 3-node cluster (1 control-plane + 2 workers) locally or in CI using `kind`:

```bash
kind create cluster --name pixelstack-sim --config k8s/kind-cluster.yaml
kubectl apply -f k8s/00-namespace.yaml
kubectl apply -f k8s/01-secrets.yaml
kubectl apply -f k8s/02-configmap.yaml
kubectl get nodes -o wide
```
