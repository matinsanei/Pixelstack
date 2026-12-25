#!/usr/bin/env bash
set -euo pipefail
ulimit -n 65536

MODE="${1:?Usage: run_after.sh <gql200|flash|gql10k|grpc200>}"
MAX_CONNS="${RUSTIFY_DB_MAX_CONNS:-48}"
SRV_BIN="/home/matin/Desktop/dev/PixelStack-Enterprise/saleor-rust/target/release/saleor-rustify"
OUT_DIR="/home/matin/Desktop/dev/PixelStack-Enterprise/saleor-rust/bench/results"
mkdir -p "$OUT_DIR"

pkill -f "target/release/saleor-rustify" 2>/dev/null || true
sleep 1

# Clean mutable rows WITHOUT touching warehouse_warehouse / warehouse_stock!
docker exec pixelstack_postgres_primary psql -U pixelstack -d saleor_bench -v ON_ERROR_STOP=1 -q -c "
TRUNCATE TABLE order_orderevent, order_orderline, order_order, warehouse_allocation, checkout_checkoutline, checkout_checkout, checkout_checkoutdelivery RESTART IDENTITY CASCADE;
UPDATE warehouse_stock SET quantity = CASE WHEN product_variant_id = 10001 THEN 100 ELSE 1000000 END, quantity_allocated = 0;
"

export RUSTIFY_DATABASE_URL="postgres://pixelstack:changeme_postgres_password@127.0.0.1:5432/saleor_bench"
export RUSTIFY_GRAPHQL_ADDR="127.0.0.1:18199"
export RUSTIFY_ADDR="127.0.0.1:51299"
export RUSTIFY_METRICS_ADDR="127.0.0.1:19199"
export RUSTIFY_DB_MAX_CONNS="$MAX_CONNS"
export RUSTIFY_DB_MIN_CONNS="16"
export RUSTIFY_DB_ACQUIRE_TIMEOUT_SECS="30"
export RUSTIFY_CACHE_TTL_MS="${RUSTIFY_CACHE_TTL_MS:-5000}"
export RUSTIFY_DISABLE_MAIL="${RUSTIFY_DISABLE_MAIL:-1}"
export RSA_PRIVATE_KEY="$(cat /tmp/test_jwt_key_pkcs8.pem)"
export RSA_PUBLIC_KEY="$(cat /tmp/test_jwt_pub.pem)"
export RUST_LOG="error"

"$SRV_BIN" > "/tmp/bench_after_${MODE}.log" 2>&1 &
SRVPID=$!
for i in $(seq 1 40); do
  if curl -sf -X POST http://127.0.0.1:18199/graphql/ -H 'Content-Type: application/json' -d '{"query":"{ shop { name } }"}' >/dev/null; then
    break
  fi
  sleep 0.25
done
PGPID=$(docker inspect pixelstack_postgres_primary --format '{{.State.Pid}}')
echo "=== [${MODE}] Server PID=$SRVPID | DB_MAX_CONNS=$MAX_CONNS | CACHE_TTL=${RUSTIFY_CACHE_TTL_MS}ms | PG PID=$PGPID ==="

# Single-purchase DB round-trip probe (only on gql200)
if [ "$MODE" = "gql200" ]; then
  docker exec pixelstack_postgres_primary psql -U pixelstack -d saleor_bench -tAc "SELECT xact_commit, tup_inserted, tup_updated, tup_fetched, tup_returned FROM pg_stat_database WHERE datname='saleor_bench';" > /tmp/pg_b.txt
  python3 - <<'PY'
import urllib.request, json, base64
URL = "http://127.0.0.1:18199/graphql/"
def gql(q, v=None):
    req = urllib.request.Request(URL, data=json.dumps({"query": q, "variables": v or {}}).encode(), headers={"Content-Type":"application/json"})
    with urllib.request.urlopen(req, timeout=15) as r: return json.loads(r.read())
vid = base64.b64encode(b"ProductVariant:500").decode()
smid = base64.b64encode(b"ShippingMethod:1").decode()
addr = {"firstName":"S","lastName":"T","streetAddress1":"1 Main","city":"NEW YORK","postalCode":"10001","country":"US","countryArea":"NY","phone":"+12125550100"}
co = gql('mutation($i:CheckoutCreateInput!){checkoutCreate(input:$i){checkout{id}}}', {"i":{"channel":"default-channel","email":"m@b.local","lines":[{"variantId":vid,"quantity":1}],"billingAddress":addr}})["data"]["checkoutCreate"]["checkout"]["id"]
gql('mutation($id:ID!,$a:AddressInput!){checkoutShippingAddressUpdate(id:$id,shippingAddress:$a){checkout{id}}}', {"id":co,"a":addr})
gql('mutation($id:ID!,$d:ID!){checkoutDeliveryMethodUpdate(id:$id,deliveryMethodId:$d){checkout{id}}}', {"id":co,"d":smid})
gql('mutation($id:ID!){checkoutComplete(id:$id){order{id}}}', {"id":co})
PY
  sleep 1
  docker exec pixelstack_postgres_primary psql -U pixelstack -d saleor_bench -tAc "SELECT xact_commit, tup_inserted, tup_updated, tup_fetched, tup_returned FROM pg_stat_database WHERE datname='saleor_bench';" > /tmp/pg_a.txt
  python3 - <<'PY'
b = [int(x) for x in open("/tmp/pg_b.txt").read().strip().split("|")]
a = [int(x) for x in open("/tmp/pg_a.txt").read().strip().split("|")]
print("AFTER 1 FULL PURCHASE DELTA:", dict(zip(["xact_commit","tup_inserted","tup_updated","tup_fetched","tup_returned"], [a[i]-b[i] for i in range(5)])))
PY
  docker exec pixelstack_postgres_primary psql -U pixelstack -d saleor_bench -v ON_ERROR_STOP=1 -q -c "
  TRUNCATE TABLE order_orderevent, order_orderline, order_order, warehouse_allocation, checkout_checkoutline, checkout_checkout, checkout_checkoutdelivery RESTART IDENTITY CASCADE;
  UPDATE warehouse_stock SET quantity_allocated = 0;
  "
fi

STOPFILE="/tmp/mon_after_${MODE}.stop"
rm -f "$STOPFILE"
python3 /home/matin/Desktop/dev/PixelStack-Enterprise/saleor-rust/bench/monitor.py \
  "$SRVPID" "$PGPID" "$OUT_DIR/after_${MODE}_telemetry.json" "$STOPFILE" &
MONPID=$!

case "$MODE" in
  gql200)
    k6 run --vus 200 --duration 45s --summary-export="$OUT_DIR/after_${MODE}_k6.json" \
      /home/matin/Desktop/dev/PixelStack-Enterprise/saleor-rust/bench/k6-purchase-10k.js 2>&1 | tail -n 35 || true
    ;;
  flash)
    k6 run --summary-export="$OUT_DIR/after_${MODE}_k6.json" \
      /home/matin/Desktop/dev/PixelStack-Enterprise/saleor-rust/bench/k6-flash-sale.js 2>&1 | tail -n 35 || true
    ;;
  gql3k)
    k6 run --summary-export="$OUT_DIR/after_${MODE}_k6.json" \
      /home/matin/Desktop/dev/PixelStack-Enterprise/saleor-rust/bench/k6-purchase-3k.js 2>&1 | tail -n 45 || true
    ;;
  gql10k)
    k6 run --summary-export="$OUT_DIR/after_${MODE}_k6.json" \
      /home/matin/Desktop/dev/PixelStack-Enterprise/saleor-rust/bench/k6-purchase-10k.js 2>&1 | tail -n 45 || true
    ;;
  grpc200)
    cd /home/matin/Desktop/dev/PixelStack-Enterprise/saleor-rust/bench
    k6 run --summary-export="$OUT_DIR/after_${MODE}_k6.json" \
      -e GRPC_ADDR=127.0.0.1:51299 -e VUS=200 -e DURATION=45s \
      k6-grpc-purchase.js 2>&1 | tail -n 35 || true
    ;;
esac

sleep 2
touch "$STOPFILE"
wait "$MONPID" || true

echo "=== [${MODE}] DB INTEGRITY ==="
docker exec pixelstack_postgres_primary psql -U pixelstack -d saleor_bench -c "
SELECT
  (SELECT count(*) FROM order_order) AS orders,
  (SELECT count(*) FROM order_orderline) AS order_lines,
  (SELECT count(*) FROM warehouse_allocation) AS alloc_rows,
  (SELECT coalesce(sum(quantity_allocated),0) FROM warehouse_allocation) AS alloc_sum,
  (SELECT coalesce(sum(quantity_allocated),0) FROM warehouse_stock) AS stock_alloc_sum,
  (SELECT count(*) FROM warehouse_stock WHERE quantity_allocated > quantity) AS oversold,
  (SELECT count(*) FROM order_order o WHERE NOT EXISTS (SELECT 1 FROM order_orderline l WHERE l.order_id = o.id)) AS empty_orders;
"

kill "$SRVPID" 2>/dev/null || true
wait "$SRVPID" 2>/dev/null || true

python3 - "$MODE" "$OUT_DIR" <<'PY'
import json, sys
mode, out_dir = sys.argv[1], sys.argv[2]
tel = json.loads(open(f"{out_dir}/after_{mode}_telemetry.json").read())
k6 = json.loads(open(f"{out_dir}/after_{mode}_k6.json").read())
m = k6["metrics"]
def gv(n, k="count"): return m.get(n, {}).get(k, 0)
orders = gv("orders_completed") or gv("grpc_orders_completed") or gv("flash_orders_minted")
wall = tel["wall_s"]
rs, pg, lg = tel["rust_server"], tel["postgres_cgroup"], tel["k6_loadgen"]
print(f"\n=== NORMALIZED [{mode}] SUMMARY ===")
print(f"Wall={wall:.2f}s | Completed={int(orders)} ({orders/wall:.2f} orders/s)")
if orders > 0:
    print(f"Rust CPU={rs['cpu_s_total']:.2f}s ({rs['avg_cores_equiv']:.2f} cores, {rs['avg_pct_of_host']:.2f}% host) -> {rs['cpu_s_total']*1000/orders:.2f} CPU-ms/order | {orders/max(rs['cpu_s_total'],1e-6):.2f} orders/CPU-core-sec")
    print(f"PG   CPU={pg['cpu_s_total']:.2f}s ({pg['avg_cores_equiv']:.2f} cores, {pg['avg_pct_of_host']:.2f}% host) -> {pg['cpu_s_total']*1000/orders:.2f} CPU-ms/order")
else:
    print(f"Rust CPU={rs['cpu_s_total']:.2f}s ({rs['avg_cores_equiv']:.2f} cores) | PG CPU={pg['cpu_s_total']:.2f}s ({pg['avg_cores_equiv']:.2f} cores)")
print(f"Rust RAM: start={rs['start']['rss_mb']:.1f}MB | peak={rs['peak_rss_mb']:.1f}MB | VmHWM={rs['kernel_hwm_mb']:.1f}MB | end={rs['end']['rss_mb']:.1f}MB | swap={rs['peak_swap_mb']:.1f}MB | fds={rs['peak_fds']}")
print(f"PG   RAM: peak={pg['peak_mem_mb']:.1f}MB | kernel_peak={pg['kernel_peak_mb']:.1f}MB")
print(f"k6   RAM: VmHWM={lg['kernel_hwm_mb']:.1f}MB | swap={lg['peak_swap_mb']:.1f}MB | cpu={lg['cpu_s_total']}s")
PY
