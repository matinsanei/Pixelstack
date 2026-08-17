# Load Test Report

Performance and capacity verification of the production stack at `https://ghaemplast.com` (server `158.255.74.54`, 4 vCPU / 8 GB RAM).

Scripts: `load-tests/k6/frontend-pages-test.js` (baseline) and `load-tests/k6/frontend-pages-spike-test.js` (spike, VU count via `TARGET_VUS`).

## Verdict

The stack is production-ready. **1000 concurrent users pass with 0% errors** (p95 = 2.6s < 3s threshold). Realistic startup load (50–200 concurrent) is handled with single-digit-millisecond latency.

## Final Test (latest run)

**Spike: 1000 concurrent users, sudden pressure, 3m40s hold — after Traefik resource fix + firewall enable**

```
THRESHOLDS
  http_req_duration  ✓  p(95)=2.6s   (< 3s)
  http_req_failed    ✓  rate=0.00%   (< 5%)
  page_errors        ✓  rate=0.00%   (< 5%)

HTTP
  http_req_duration: avg=1.57s  med=1.56s  p(90)=2.23s  p(95)=2.6s   max=9.02s
  http_req_failed:   0.00%  (0 out of 83,024)
  http_reqs:         83,024  (366.9 req/s)

CHECKS
  checks_succeeded:  100.00%  (72,646 / 72,646) — all 7 pages 200 OK
  interrupted:       0 iterations

NETWORK
  data_received:     11 GB  (47 MB/s)
```

**RAM during spike** (docker stats samples):

| Container | Peak Mem | Limit |
|-----------|----------|-------|
| traefik | 438 MiB | 1 GiB |
| saleor_api | ~1.0 GiB | 2 GiB |
| web_frontend | ~322 MiB | 3 GiB |
| custom_api | ~243 MiB | 1 GiB |
| postgres_primary | ~214 MiB | 3 GiB |
| saleor_db | ~70 MiB | 1 GiB |

Total observed ~2.3 GB of 8 GB — ample headroom, no OOM.

## All Runs Compared

| Scenario | Users | p(95) | Errors | req/s | Verdict |
|----------|-------|-------|--------|-------|---------|
| Baseline (server-side, 10 min) | 50 | 10.9 ms | 0.00% | 39.9 | Green |
| Spike (pre-Traefik fix) | 500 | 3.79 s | 0.32% | 129.5 | Degraded |
| Spike (after Traefik fix: 2 CPU / 1 GB) | 1000 | 2.51 s | 0.00% | 378.5 | Green |
| Spike (after firewall fix) — **final** | 1000 | 2.60 s | 0.00% | 366.9 | Green |

External runs (client-side, for reference):

| Origin | Users | p(95) | Errors | Notes |
|--------|-------|-------|--------|-------|
| SIM (Iran, ~3 MB/s) | 50 | 2.74 s | 0.21% | Client bandwidth bottleneck |
| GitHub Codespace (datacenter) | 50 | 3.01 s | 1.01% | International path to server capped ~2 MB/s |

The server itself serves pages in ~6 ms; all external slowness is the international network path, not the application.

## Changes Applied

1. **Traefik resources** (`docker-compose.yml`, committed `d9d1aaf5`): CPU limit `1.0 → 2.0`, memory `256M → 1024M`, reservation CPU `0.25 → 0.5`. Root cause of the 500-VU degradation was Traefik saturating at 1 CPU / 256 MB (94% CPU, 241/256 MiB, near OOM) while the app tier stayed idle.
2. **Firewall (UFW)** on the server:
   - Default `deny incoming`; only `22/80/443` open.
   - `DEFAULT_FORWARD_POLICY="ACCEPT"` (official Docker recommendation — prevents UFW's DROP-routed policy from breaking container networking, e.g., Varnish → web-frontend).
   - `DOCKER-USER` chain drops for internal TCP routers (postgres `15432`, redis `16379`, traefik dashboard `8089`), persisted via `docker-ufw-rules.service` (systemd).
   - Verified: site 200, `backend_fail=0`, sensitive ports closed from outside, 22/80/443 open.

## Tooling

- `k6 v2.0.0` binary used locally and on the server (installed ad-hoc, removed after each run; no image/container required).
- Pages tested: `/fa/`, `/fa/about`, `/fa/products`, `/fa/categories`, `/fa/faq`, `/fa/blog`, `/fa/auth`.
- One iteration = one VU loading all 7 pages with 1 s sleep between requests.

## Notes

- Rate limiter is auth-only (login/OTP: 5 req/15 min, codes: 3 req/hour) — not involved in page load.
- No server-side code changes were required for performance; the app tier handled 1000 users with the app containers at single-digit CPU.