.PHONY: help install upgrade delete status logs shell clean apply-all check-storage-node migrate-overlay-selectors

# متغیرها
NAMESPACE := pixelstack
KUBECTL := kubectl

# رنگ‌ها
GREEN := \033[0;32m
RED := \033[0;31m
YELLOW := \033[1;33m
NC := \033[0m

help: ## نمایش راهنما
	@echo "$(GREEN)PixelStack Kubernetes Deployment$(NC)"
	@echo ""
	@echo "استفاده: make [command]"
	@echo ""
	@echo "دستورات موجود:"
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  $(GREEN)%-15s$(NC) %s\n", $$1, $$2}'

check: ## بررسی پیش‌نیازها
	@echo "$(GREEN)بررسی پیش‌نیازها...$(NC)"
	@command -v kubectl >/dev/null 2>&1 || { echo "kubectl یافت نشد"; exit 1; }
	@kubectl cluster-info >/dev/null 2>&1 || { echo "اتصال به کلاستر برقرار نیست"; exit 1; }
	@echo "$(GREEN)✓ همه چیز آماده است$(NC)"

namespace: ## ساخت Namespace
	$(KUBECTL) apply -f k8s/00-namespace.yaml

secrets: ## ساخت Secrets
	$(KUBECTL) apply -f k8s/01-secrets.yaml

configmaps: ## ساخت ConfigMaps
	$(KUBECTL) apply -f k8s/02-configmap.yaml
	$(KUBECTL) apply -f k8s/04-app-configs.yaml

check-storage-node: ## بررسی برچسب نود ذخیره‌سازی
	@if ! $(KUBECTL) get nodes -l pixelstack.io/role=data --no-headers 2>/dev/null | grep -q .; then \
		echo "$(RED)Error: no node is labeled pixelstack.io/role=data. Label a storage node first: kubectl label node <node> pixelstack.io/role=data$(NC)"; \
		exit 1; \
	fi

storage: check-storage-node ## ساخت Storage
	$(KUBECTL) apply -f k8s/03-storage.yaml

databases: ## استقرار دیتابیس‌ها
	@echo "$(GREEN)استقرار PostgreSQL...$(NC)"
	$(KUBECTL) apply -f k8s/10-postgres.yaml
	@echo "$(GREEN)استقرار Redis...$(NC)"
	$(KUBECTL) apply -f k8s/11-redis.yaml
	@echo "$(YELLOW)صبر برای آماده شدن دیتابیس‌ها...$(NC)"
	$(KUBECTL) wait --for=condition=ready pod -l app=postgres-primary -n $(NAMESPACE) --timeout=300s || true
	$(KUBECTL) wait --for=condition=ready pod -l app=redis-master -n $(NAMESPACE) --timeout=300s || true

infrastructure: ## استقرار زیرساخت
	$(KUBECTL) apply -f k8s/12-infrastructure.yaml

backend: ## استقرار Backend
	$(KUBECTL) apply -f k8s/13-backend-apps.yaml

frontend: ## استقرار Frontend
	$(KUBECTL) apply -f k8s/14-frontend-apps.yaml

services: ## ساخت Services
	$(KUBECTL) apply -f k8s/20-services.yaml

ingress: ## پیکربندی Ingress
	$(KUBECTL) apply -f k8s/30-ingress.yaml

autoscaling: ## فعال‌سازی Autoscaling
	$(KUBECTL) apply -f k8s/40-autoscaling.yaml

network-policies: ## اعمال Network Policies
	$(KUBECTL) apply -f k8s/50-network-policies.yaml

cert-manager: ## پیکربندی SSL/TLS
	$(KUBECTL) apply -f k8s/51-cert-manager.yaml

install: check namespace secrets configmaps storage databases infrastructure backend frontend services ingress autoscaling ## نصب کامل
	@echo "$(GREEN)نصب با موفقیت انجام شد!$(NC)"
	@echo "$(YELLOW)برای بررسی وضعیت: make status$(NC)"

upgrade: check-storage-node ## بروزرسانی
	$(KUBECTL) delete deployment cadvisor -n $(NAMESPACE) --ignore-not-found=true
	$(KUBECTL) delete deployment postgres-backup -n $(NAMESPACE) --ignore-not-found=true
	$(KUBECTL) apply -f k8s/ --recursive
	@echo "$(GREEN)بروزرسانی انجام شد$(NC)"

migrate-overlay-selectors: ## مهاجرت selectorهای قدیمی پیش از اعمال Kustomize overlay
	@err_file=$$(mktemp); \
	if items="$$($(KUBECTL) get deployment,statefulset -n $(NAMESPACE) -o jsonpath='{range .items[*]}{.kind}/{.metadata.name}{"\t"}{.metadata.uid}{"\t"}{.spec.selector.matchLabels.environment}{"\n"}{end}' 2>"$$err_file")"; then \
		rm -f "$$err_file"; \
		printf '%s\n' "$$items" | while IFS=$$(printf '\t') read -r kind_name uid env_sel; do \
			[ -n "$$kind_name" ] || continue; \
			if [ -n "$$env_sel" ]; then \
				cur_uid="$$($(KUBECTL) get "$$kind_name" -n $(NAMESPACE) -o jsonpath='{.metadata.uid}' 2>/dev/null || true)"; \
				if [ "$$cur_uid" = "$$uid" ]; then \
					case "$$kind_name" in \
						StatefulSet/*) \
							echo "$(YELLOW)Orphan-deleting $$kind_name with legacy environment selector (PVCs/pods preserved)...$(NC)"; \
							$(KUBECTL) delete "$$kind_name" -n $(NAMESPACE) --cascade=orphan --ignore-not-found=true ;; \
						*) \
							echo "$(YELLOW)Deleting $$kind_name with legacy environment selector...$(NC)"; \
							$(KUBECTL) delete "$$kind_name" -n $(NAMESPACE) --ignore-not-found=true ;; \
					esac; \
				fi; \
			fi; \
		done; \
	else \
		err="$$(cat "$$err_file")"; \
		rm -f "$$err_file"; \
		if echo "$$err" | grep -qiE "NotFound|not found"; then \
			true; \
		else \
			echo "$(RED)Failed to inspect workloads in $(NAMESPACE): $$err$(NC)" >&2; \
			exit 1; \
		fi; \
	fi

apply-all: check-storage-node ## اعمال همه فایل‌ها
	$(KUBECTL) delete deployment cadvisor -n $(NAMESPACE) --ignore-not-found=true
	$(KUBECTL) delete deployment postgres-backup -n $(NAMESPACE) --ignore-not-found=true
	$(KUBECTL) apply -f k8s/ --recursive

delete: ## حذف همه منابع
	@echo "$(YELLOW)در حال حذف...$(NC)"
	$(KUBECTL) delete namespace $(NAMESPACE)
	@echo "$(GREEN)حذف انجام شد$(NC)"

status: ## نمایش وضعیت
	@echo "$(GREEN)=== Pods ===$(NC)"
	@$(KUBECTL) get pods -n $(NAMESPACE)
	@echo ""
	@echo "$(GREEN)=== Services ===$(NC)"
	@$(KUBECTL) get svc -n $(NAMESPACE)
	@echo ""
	@echo "$(GREEN)=== Ingress ===$(NC)"
	@$(KUBECTL) get ingress -n $(NAMESPACE)
	@echo ""
	@echo "$(GREEN)=== HPA ===$(NC)"
	@$(KUBECTL) get hpa -n $(NAMESPACE)

pods: ## لیست Pods
	$(KUBECTL) get pods -n $(NAMESPACE) -o wide

svc: ## لیست Services
	$(KUBECTL) get svc -n $(NAMESPACE)

pvc: ## لیست PersistentVolumeClaims
	$(KUBECTL) get pvc -n $(NAMESPACE)

describe-pod: ## توضیحات یک Pod (استفاده: make describe-pod POD=pod-name)
	$(KUBECTL) describe pod $(POD) -n $(NAMESPACE)

logs: ## نمایش لاگ یک Pod (استفاده: make logs POD=pod-name)
	$(KUBECTL) logs -f $(POD) -n $(NAMESPACE)

shell: ## باز کردن shell در یک Pod (استفاده: make shell POD=pod-name)
	$(KUBECTL) exec -it $(POD) -n $(NAMESPACE) -- /bin/sh

port-forward: ## Port Forward یک سرویس (استفاده: make port-forward SVC=service-name PORT=8080:80)
	$(KUBECTL) port-forward -n $(NAMESPACE) svc/$(SVC) $(PORT)

scale: ## تغییر تعداد replicas (استفاده: make scale DEPLOY=deployment-name REPLICAS=3)
	$(KUBECTL) scale deployment $(DEPLOY) --replicas=$(REPLICAS) -n $(NAMESPACE)

restart: ## Restart یک Deployment (استفاده: make restart DEPLOY=deployment-name)
	$(KUBECTL) rollout restart deployment $(DEPLOY) -n $(NAMESPACE)

rollout-status: ## وضعیت Rollout (استفاده: make rollout-status DEPLOY=deployment-name)
	$(KUBECTL) rollout status deployment $(DEPLOY) -n $(NAMESPACE)

rollback: ## بازگشت به نسخه قبلی (استفاده: make rollback DEPLOY=deployment-name)
	$(KUBECTL) rollout undo deployment $(DEPLOY) -n $(NAMESPACE)

top: ## نمایش استفاده منابع
	@echo "$(GREEN)=== Node Resources ===$(NC)"
	$(KUBECTL) top nodes
	@echo ""
	@echo "$(GREEN)=== Pod Resources ===$(NC)"
	$(KUBECTL) top pods -n $(NAMESPACE)

events: ## نمایش رویدادها
	$(KUBECTL) get events -n $(NAMESPACE) --sort-by='.lastTimestamp'

clean: ## پاک‌سازی منابع موقت
	@echo "$(GREEN)پاک‌سازی...$(NC)"
	$(KUBECTL) delete pod --field-selector status.phase=Failed -n $(NAMESPACE)
	$(KUBECTL) delete pod --field-selector status.phase=Succeeded -n $(NAMESPACE)

dashboard: ## باز کردن Kubernetes Dashboard
	$(KUBECTL) proxy

backup-secrets: ## Backup از Secrets
	@mkdir -p backups
	$(KUBECTL) get secrets -n $(NAMESPACE) -o yaml > backups/secrets-backup-$$(date +%Y%m%d-%H%M%S).yaml
	@echo "$(GREEN)Backup ذخیره شد$(NC)"

# Quick access shortcuts
api: ## Port forward به Custom API
	$(KUBECTL) port-forward -n $(NAMESPACE) svc/custom-api 4000:4000

strapi: ## Port forward به Strapi
	$(KUBECTL) port-forward -n $(NAMESPACE) svc/strapi-enterprise 1337:1337

postgres: ## اتصال به PostgreSQL
	$(KUBECTL) exec -it postgres-primary-0 -n $(NAMESPACE) -- psql -U pixelstack

redis: ## اتصال به Redis
	$(KUBECTL) exec -it redis-master-0 -n $(NAMESPACE) -- redis-cli

traefik-dashboard: ## Port forward به Traefik Dashboard
	$(KUBECTL) port-forward -n $(NAMESPACE) svc/traefik 8080:8080

jaeger-ui: ## Port forward به Jaeger UI
	$(KUBECTL) port-forward -n $(NAMESPACE) svc/jaeger 16686:16686

minio-console: ## Port forward به MinIO Console
	$(KUBECTL) port-forward -n $(NAMESPACE) svc/minio 9001:9001
