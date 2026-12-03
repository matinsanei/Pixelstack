# Load Tests (k6)

## Unified suite

`k6/unified-suite.js` runs two HTTP scenarios (commerce catalog, CMS health) and,
when `WS_URL` is set, a realtime WebSocket handshake scenario.

```sh
# Published endpoints
k6 run load-tests/k6/unified-suite.js \
  -e SALEOR_URL=https://api-rust.example.com/graphql/ \
  -e CMS_URL=https://artemis-api.example.com/health \
  -e WS_URL=wss://rt.example.com/ws
```

Environment:

| Variable | Default | Meaning |
|----------|---------|---------|
| `SALEOR_URL` | `https://api-rust.localhost/graphql/` | saleor-rust GraphQL endpoint |
| `CMS_URL` | `http://127.0.0.1:3100/health` | CMS/Artemis health endpoint |
| `WS_URL` | unset | realtime `rt.v1` WebSocket endpoint |

Thresholds fail a scenario above 1% errors or p95 > 250 ms. The WebSocket
scenario accepts 101/401/403 as "routed" because a valid `rt.v1` ticket is
required to complete the application-level handshake.

## E2E smoke

`scripts/smoke-e2e.sh` covers Traefik, saleor-rust GraphQL, social-rust CMS
health, Artemis, the storefront and (when `WS_URL` is set) the realtime
WebSocket. Internal-only services are probed with `docker exec`. Run with
`SMOKE_BOOT=1` to start the stack first.
