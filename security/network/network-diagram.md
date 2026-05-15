# PixelStack Network Security Architecture
# ═══════════════════════════════════════════════════════════════════════════════

## Network Segmentation Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           INTERNET (Untrusted)                               │
└────────────────────────────────┬────────────────────────────────────────────┘
                                 │
                    ┌────────────▼────────────┐
                    │   Host Firewall         │
                    │   (iptables/nftables)   │
                    │   Ports: 80, 443, 22    │
                    └────────────┬────────────┘
                                 │
                    ┌────────────▼────────────┐
                    │      Traefik Proxy      │
                    │   (DMZ Network)         │
                    │   172.20.1.0/24         │
                    └────────────┬────────────┘
                                 │
                 ┌───────────────┼───────────────┐
                 │               │               │
        ┌────────▼────────┐ ┌───▼────┐ ┌───────▼────────┐
        │  Frontend Net   │ │ API Net│ │  Monitoring    │
        │  172.20.10.0/24 │ │172.20. │ │  172.20.50.0/24│
        │                 │ │20.0/24 │ │                │
        │ • web-frontend  │ │• custom│ │ • Prometheus   │
        │ • admin-frontend│ │  -api  │ │ • Grafana      │
        │ • saleor-dash   │ │• saleor│ │ • Jaeger       │
        │ • artemis-front │ │  -api  │ │ • Alertmanager │
        └─────────────────┘ │• artemis│ └────────────────┘
                            │  -api  │
                            │• strapi│
                            └───┬────┘
                                │
                    ┌───────────┼───────────┐
                    │           │           │
           ┌────────▼──────┐ ┌─▼────────┐ ┌▼──────────┐
           │  Database Net │ │Cache Net │ │Storage Net│
           │ 172.20.30.0/24│ │172.20.   │ │172.20.    │
           │               │ │40.0/24   │ │60.0/24    │
           │• postgres-*   │ │• redis-* │ │• minio-*  │
           │• pgbouncer    │ │• sentinel│ │           │
           │• saleor-db    │ │          │ │           │
           │• clickhouse   │ │          │ │           │
           └───────────────┘ └──────────┘ └───────────┘
```

## Trust Zones & Access Control Matrix

### Zone 1: DMZ (Demilitarized Zone)
**Network:** 172.20.1.0/24
**Services:** Traefik, Authelia
**Access:**
- FROM: Internet (ports 80, 443)
- TO: All internal zones (reverse proxy)
- Security: Rate limiting, WAF, DDoS protection

### Zone 2: Frontend Network
**Network:** 172.20.10.0/24
**Services:** web-frontend, admin-frontend, saleor-dashboard, artemis-frontend
**Access:**
- FROM: DMZ only
- TO: API Network, Storage Network (read-only)
- Security: No direct database access, read-only storage

### Zone 3: API Network
**Network:** 172.20.20.0/24
**Services:** custom-api, saleor-api, artemis-api, strapi-enterprise, saleor-worker
**Access:**
- FROM: DMZ, Frontend Network
- TO: Database Network, Cache Network, Storage Network
- Security: Authentication required, rate limiting

### Zone 4: Database Network
**Network:** 172.20.30.0/24
**Services:** postgres-primary, postgres-replica-*, pgbouncer, saleor-db, clickhouse-*
**Access:**
- FROM: API Network only
- TO: None (isolated)
- Security: Encrypted connections, no external access

### Zone 5: Cache Network
**Network:** 172.20.40.0/24
**Services:** redis-master, redis-replica-*, redis-sentinel-*, saleor-redis
**Access:**
- FROM: API Network only
- TO: None (isolated)
- Security: Password authentication, no external access

### Zone 6: Storage Network
**Network:** 172.20.60.0/24
**Services:** minio-1, minio-2, minio-3, minio-4, minio-lb
**Access:**
- FROM: API Network (read/write), Frontend Network (read-only via CDN)
- TO: None
- Security: Access key authentication, bucket policies

### Zone 7: Monitoring Network
**Network:** 172.20.50.0/24
**Services:** Prometheus, Grafana, Jaeger, Alertmanager, exporters
**Access:**
- FROM: DMZ (authenticated users only)
- TO: All zones (metrics collection)
- Security: Authelia SSO, read-only access to services

## Network Flow Rules

### Allowed Flows
1. Internet → Traefik (80, 443)
2. Traefik → Frontend Services (3000, 5173, 80)
3. Traefik → API Services (3000, 8000, 3100, 1337)
4. Frontend → API Services (HTTP/HTTPS)
5. API Services → Database (5432, 9000)
6. API Services → Cache (6379, 26379)
7. API Services → Storage (9000)
8. Monitoring → All Services (metrics ports)

### Blocked Flows
1. Internet → Any service except Traefik
2. Frontend → Database (direct)
3. Frontend → Cache (direct)
4. Database → Internet
5. Cache → Internet
6. Any service → Host SSH (except from trusted IPs)

## Implementation Notes

1. **Docker Networks:** Each zone is a separate Docker bridge network
2. **Service Attachment:** Services attach only to networks they need
3. **Internal Networks:** Database and Cache networks are marked as `internal: true`
4. **Network Policies:** Enforced via Docker network isolation + iptables
5. **Monitoring Exception:** Monitoring services can scrape metrics from all zones

## Security Benefits

✅ **Lateral Movement Prevention:** Compromised frontend can't access database
✅ **Blast Radius Reduction:** Breach contained to single zone
✅ **Defense in Depth:** Multiple layers of network isolation
✅ **Compliance Ready:** Meets PCI-DSS, HIPAA network segmentation requirements
✅ **Zero Trust:** No implicit trust between zones
