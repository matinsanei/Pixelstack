# 🚀 PixelStack Monitoring Stack

Complete enterprise-grade monitoring infrastructure with Prometheus, Grafana, and comprehensive alerting.

## 📊 Architecture

```
┌────────────────────────────────────────────────────────────┐
│                   Monitoring Stack                          │
├────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌─────────────┐    ┌─────────────┐    ┌──────────────┐  │
│  │   Custom    │───▶│ Prometheus  │───▶│   Grafana    │  │
│  │     API     │    │   :9090     │    │    :3001     │  │
│  │ /metrics    │    │             │    │              │  │
│  └─────────────┘    └─────────────┘    └──────────────┘  │
│                            │                               │
│                            ▼                               │
│  ┌─────────────┐    ┌─────────────┐                       │
│  │    Node     │───▶│ AlertManager│                       │
│  │  Exporter   │    │   :9093     │                       │
│  │   :9100     │    │             │                       │
│  └─────────────┘    └─────────────┘                       │
│                                                             │
│  ┌─────────────┐    ┌─────────────┐                       │
│  │  cAdvisor   │───▶│   Redis     │                       │
│  │   :8080     │    │  Exporter   │                       │
│  └─────────────┘    │   :9121     │                       │
│                      └─────────────┘                       │
│                                                             │
│  ┌─────────────┐                                           │
│  │  Postgres   │                                           │
│  │  Exporter   │                                           │
│  │   :9187     │                                           │
│  └─────────────┘                                           │
└────────────────────────────────────────────────────────────┘
```

## 🎯 Features

### Metrics Collection
- **Custom API Metrics** (15+ metrics):
  - HTTP requests (count, duration, status codes)
  - Database queries (count, duration, connection pool)
  - Cache operations (hit rate, operations count)
  - Redis connection status (master + replicas)
  - Circuit breaker states
  - Business metrics (orders, revenue, users)
  - Application errors (by type and severity)

- **System Metrics** (Node Exporter):
  - CPU usage per core
  - Memory usage and available
  - Disk I/O and space
  - Network traffic
  - System load

- **Container Metrics** (cAdvisor):
  - CPU usage per container
  - Memory usage per container
  - Network I/O per container
  - Disk I/O per container

- **Database Metrics**:
  - PostgreSQL: Connections, queries, replication lag
  - Redis: Memory usage, commands, keys, replication

### Visualization (Grafana)
- **API Performance Dashboard**:
  - Request rate and response times (P50, P95, P99)
  - Error rates and active requests
  - Top endpoints by traffic
  - Cache hit rates and operations
  - Database query performance
  - Circuit breaker states

- **Business Metrics Dashboard**:
  - Total orders and revenue (24h)
  - Active users (real-time)
  - Order success/cancellation rates
  - Revenue by currency
  - Hourly order trends (heatmap)

### Alerting (Prometheus + AlertManager)
- **API Alerts**:
  - High error rate (>5%)
  - Slow response time (P95 >1s, >5s)
  - High request rate (>1000 req/s)

- **Cache Alerts**:
  - Low cache hit rate (<80%)
  - Redis connection down
  - High cache error rate (>10%)

- **Database Alerts**:
  - Slow queries (P95 >0.5s)
  - High error rate (>5%)
  - Connection pool exhaustion (>10 waiting)

- **Circuit Breaker Alerts**:
  - Circuit breaker open (critical)
  - Circuit breaker half-open (warning)

- **System Alerts**:
  - High CPU usage (>80%)
  - High memory usage (>85%)
  - Low disk space (<15%)

- **Business Alerts**:
  - No orders (30 minutes)
  - High cancellation rate (>20%)

## 🚀 Quick Start

### 1. Start Monitoring Stack

```bash
cd database-infrastructure

# Start all monitoring services (set GRAFANA_ADMIN_PASSWORD first)
export GRAFANA_ADMIN_PASSWORD="change_this_grafana_password"
docker compose -f docker-compose.monitoring.yml up -d

# Check status
docker compose -f docker-compose.monitoring.yml ps

# View logs
docker compose -f docker-compose.monitoring.yml logs -f
```

### 2. Access UIs

| Service | URL | Default Credentials |
|---------|-----|---------------------|
| **Grafana** | http://localhost:3001 | admin / $GRAFANA_ADMIN_PASSWORD |
| **Prometheus** | http://localhost:9090 | - |
| **AlertManager** | http://localhost:9093 | - |
| **Node Exporter** | http://localhost:9100/metrics | - |
| **cAdvisor** | http://localhost:8082 | - |

> **Note:** An existing `grafana-data` volume retains the admin password set on first startup; changing `GRAFANA_ADMIN_PASSWORD` does not overwrite it. Log in with the original password or reset it via `docker compose -f docker-compose.monitoring.yml exec grafana grafana cli admin reset-admin-password <new-password>`.

### 3. Verify Metrics Collection

**Check Prometheus Targets:**
```
http://localhost:9090/targets
```
All targets should be in "UP" state.

**Test API Metrics:**
```bash
curl http://localhost:3000/metrics
```

### 4. View Dashboards

1. Open Grafana: http://localhost:3001
2. Login (admin / admin)
3. Navigate to "Dashboards" → "PixelStack"
4. Available dashboards:
   - **API Performance**: Real-time performance metrics
   - **Business Metrics**: KPIs and business analytics

## 📁 File Structure

```
database-infrastructure/
├── docker-compose.monitoring.yml       # Main monitoring stack
│
├── monitoring/
│   ├── prometheus/
│   │   ├── prometheus.yml             # Prometheus config
│   │   └── alerts/
│   │       ├── database-alerts.yml    # Database alert rules
│   │       └── api-alerts.yml         # API alert rules
│   │
│   ├── grafana/
│   │   ├── provisioning/
│   │   │   ├── datasources/
│   │   │   │   └── prometheus.yml     # Auto-configure datasource
│   │   │   └── dashboards/
│   │   │       └── pixelstack.yml    # Auto-load dashboards
│   │   └── dashboards/
│   │       ├── api-performance.json   # API dashboard
│   │       └── business-metrics.json  # Business dashboard
│   │
│   └── alertmanager/
│       └── alertmanager.yml           # Alert routing config
```

## 🔧 Configuration

### Prometheus Scrape Intervals

Default: 15 seconds
```yaml
global:
  scrape_interval: 15s
  evaluation_interval: 15s
```

Custom per job:
```yaml
scrape_configs:
  - job_name: 'custom-api'
    scrape_interval: 15s  # More frequent for API
```

### Data Retention

**Prometheus**: 30 days
```yaml
--storage.tsdb.retention.time=30d
```

**Grafana**: Configured per dashboard

### Alert Configuration

**Edit Alert Rules:**
```bash
# API alerts
nano monitoring/prometheus/alerts/api-alerts.yml

# Database alerts
nano monitoring/prometheus/alerts/database-alerts.yml

# Reload Prometheus config (SIGHUP; GRAFANA_ADMIN_PASSWORD must be set for Compose validation)
export GRAFANA_ADMIN_PASSWORD="${GRAFANA_ADMIN_PASSWORD:?GRAFANA_ADMIN_PASSWORD must be set}"
docker compose -f docker-compose.monitoring.yml kill -s SIGHUP prometheus
```

**Configure Alert Receivers:**
```bash
nano monitoring/alertmanager/alertmanager.yml
```

Update SMTP settings for email alerts:
```yaml
global:
  smtp_smarthost: 'smtp.gmail.com:587'
  smtp_from: 'alerts@yourcompany.com'
  smtp_auth_username: 'alerts@yourcompany.com'
  smtp_auth_password: 'your-password'
```

Uncomment Slack/PagerDuty sections if needed.

## 📊 Custom Metrics

### Adding New Metrics in API

**1. Define metric in metrics.service.ts:**
```typescript
export const customMetric = new promClient.Counter({
  name: 'pixelstack_custom_metric_total',
  help: 'Description of custom metric',
  labelNames: ['label1', 'label2']
});

// Increment metric
customMetric.inc({ label1: 'value1', label2: 'value2' });
```

**2. Metric types:**
- **Counter**: Monotonically increasing (requests, errors)
- **Gauge**: Can go up/down (active users, memory usage)
- **Histogram**: Distribution of values (response times)
- **Summary**: Similar to histogram with quantiles

**3. Best Practices:**
- Use descriptive names with `pixelstack_` prefix
- Add helpful descriptions
- Use labels for dimensions (but not too many)
- Keep cardinality low (<1000 unique combinations)

### Querying Metrics

**PromQL Examples:**

```promql
# Request rate over last 5 minutes
rate(pixelstack_http_requests_total[5m])

# P95 response time
histogram_quantile(0.95, rate(pixelstack_http_request_duration_seconds_bucket[5m]))

# Error rate percentage
(rate(pixelstack_http_requests_total{status=~"5.."}[5m]) / rate(pixelstack_http_requests_total[5m])) * 100

# Average order value
increase(pixelstack_revenue_total[24h]) / increase(pixelstack_orders_total[24h])

# Top 10 endpoints by traffic
topk(10, sum by (route) (rate(pixelstack_http_requests_total[5m])))
```

## 🔔 Alert Management

### View Active Alerts

**Prometheus:**
```
http://localhost:9090/alerts
```

**AlertManager:**
```
http://localhost:9093/#/alerts
```

### Silence Alerts

Temporary disable alerts during maintenance:

```bash
# Via AlertManager UI
http://localhost:9093/#/silences

# Or via API
curl -X POST http://localhost:9093/api/v2/silences \
  -H "Content-Type: application/json" \
  -d '{
    "matchers": [{
      "name": "alertname",
      "value": "HighAPIErrorRate",
      "isRegex": false
    }],
    "startsAt": "2024-01-01T12:00:00Z",
    "endsAt": "2024-01-01T14:00:00Z",
    "comment": "Maintenance window"
  }'
```

### Test Alerts

**Trigger test alert:**
```bash
# Cause high CPU usage
stress --cpu 8 --timeout 60s

# Send test notification
amtool alert add test_alert severity=critical --alertmanager.url=http://localhost:9093
```

## 🛠️ Maintenance

### Backup

**Prometheus data:**
```bash
docker run --rm -v prometheus-data:/data -v $(pwd)/backup:/backup alpine \
  tar czf /backup/prometheus-$(date +%Y%m%d).tar.gz /data
```

**Grafana data:**
```bash
docker run --rm -v grafana-data:/data -v $(pwd)/backup:/backup alpine \
  tar czf /backup/grafana-$(date +%Y%m%d).tar.gz /data
```

### Restore

```bash
docker run --rm -v prometheus-data:/data -v $(pwd)/backup:/backup alpine \
  tar xzf /backup/prometheus-20240101.tar.gz -C /data
```

### Clean Up Old Data

Prometheus automatically removes old data based on retention policy (30 days).

To manually cleanup:
```bash
# Stop Prometheus
docker-compose -f docker-compose.monitoring.yml stop prometheus

# Remove old data
docker run --rm -v prometheus-data:/prometheus alpine \
  find /prometheus -name "*.tsdb" -mtime +30 -delete

# Start Prometheus
docker-compose -f docker-compose.monitoring.yml start prometheus
```

## 📈 Performance Tuning

### Prometheus

**Reduce memory usage:**
```yaml
# Lower retention
--storage.tsdb.retention.time=15d

# Increase scrape interval
scrape_interval: 30s
```

**Increase storage:**
```yaml
deploy:
  resources:
    limits:
      memory: 4GB  # Increase from 2GB
```

### Grafana

**Improve dashboard performance:**
- Use shorter time ranges
- Limit panel queries
- Enable query caching
- Use template variables

**Resource limits:**
```yaml
deploy:
  resources:
    limits:
      memory: 1GB  # Increase from 512MB
      cpus: '1.0'  # Increase from 0.5
```

## 🔍 Troubleshooting

### Prometheus Not Scraping Targets

**Check target status:**
```
http://localhost:9090/targets
```

**Common issues:**
- Target not accessible: Check network connectivity
- Target not exposing metrics: Verify `/metrics` endpoint
- DNS issues: Use IP instead of hostname
- Firewall: Ensure ports are open

**Debug:**
```bash
# Test metrics endpoint
curl http://pixelstack_custom_api:3000/metrics

# Check Prometheus logs
docker logs prometheus

# Verify network connectivity
docker exec prometheus ping pixelstack_custom_api
```

### Grafana Not Showing Data

**Check:**
1. Datasource connection: Configuration → Datasources → Test
2. Time range: Ensure data exists in selected range
3. Prometheus query: Test in Prometheus UI first
4. Dashboard refresh: Auto-refresh enabled?

**Debug:**
```bash
# Check Grafana logs
docker logs grafana

# Test Prometheus query
curl -G 'http://localhost:9090/api/v1/query' \
  --data-urlencode 'query=up'
```

### Alerts Not Firing

**Check:**
1. Alert rules loaded: http://localhost:9090/rules
2. Alert conditions met: Check metric values
3. AlertManager connected: http://localhost:9090/config
4. Alert receiver configured: Check alertmanager.yml

**Debug:**
```bash
# View alert rules
curl http://localhost:9090/api/v1/rules

# Check AlertManager logs
docker logs alertmanager

# Test alert webhook
curl -X POST http://localhost:5001/webhook \
  -H "Content-Type: application/json" \
  -d '{"status": "firing", "alerts": []}'
```

### High Memory Usage

**Prometheus:**
- Reduce retention period
- Lower scrape frequency
- Reduce number of metrics (drop unused)
- Add relabeling rules to filter metrics

**Grafana:**
- Limit concurrent users
- Reduce dashboard complexity
- Enable query caching

### Missing Metrics

**Check:**
1. API exposing metrics: `curl http://localhost:3000/metrics`
2. Prometheus scraping: Check targets page
3. Metric name correct: Check `/metrics` output
4. Query syntax: Validate in Prometheus UI

## 📚 Resources

- **Prometheus**: https://prometheus.io/docs/
- **Grafana**: https://grafana.com/docs/
- **PromQL**: https://prometheus.io/docs/prometheus/latest/querying/basics/
- **AlertManager**: https://prometheus.io/docs/alerting/latest/alertmanager/
- **Node Exporter**: https://github.com/prometheus/node_exporter
- **cAdvisor**: https://github.com/google/cadvisor

## 🎯 Next Steps

1. **Configure Email Alerts**: Update AlertManager SMTP settings
2. **Add Slack Integration**: Configure Slack webhooks
3. **Create Custom Dashboards**: Build team-specific views
4. **Set Up PagerDuty**: For critical alerts during on-call
5. **Enable Authentication**: Secure Grafana with OAuth
6. **Add More Exporters**: JMX, Nginx, etc.
7. **Implement Log Aggregation**: Add Loki + Promtail
8. **Set Up Tracing**: Add Jaeger/Tempo for distributed tracing

---

**Need Help?** Contact DevOps team or check internal documentation.
