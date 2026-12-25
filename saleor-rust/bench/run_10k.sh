#!/usr/bin/env bash
set -euo pipefail
ulimit -n 65536
echo "ulimit -n = $(ulimit -n)"

pkill -f "target/release/saleor-rustify" 2>/dev/null || true
sleep 1

export RUSTIFY_DATABASE_URL="postgres://pixelstack:changeme_postgres_password@127.0.0.1:5432/saleor_bench"
export RUSTIFY_GRAPHQL_ADDR="127.0.0.1:18199"
export RUSTIFY_ADDR="127.0.0.1:51299"
export RUSTIFY_METRICS_ADDR="127.0.0.1:19199"
export RSA_PRIVATE_KEY="$(cat /tmp/test_jwt_key_pkcs8.pem)"
export RSA_PUBLIC_KEY="$(cat /tmp/test_jwt_pub.pem)"
export RUST_LOG="warn"

/home/matin/Desktop/dev/PixelStack-Enterprise/saleor-rust/target/release/saleor-rustify > /tmp/bench_10k_srv.log 2>&1 &
SRVPID=$!
for i in $(seq 1 40); do
  if curl -sf -X POST http://127.0.0.1:18199/graphql/ -H 'Content-Type: application/json' -d '{"query":"{ shop { name } }"}' >/dev/null; then
    break
  fi
  sleep 0.25
done
PGPID=$(docker inspect pixelstack_postgres_primary --format '{{.State.Pid}}')
echo "Server PID=$SRVPID (max open files=$(grep 'Max open files' /proc/$SRVPID/limits | awk '{print $4}')), PG PID=$PGPID"

mkdir -p /home/matin/Desktop/dev/PixelStack-Enterprise/saleor-rust/bench/results
STOPFILE=/tmp/mon_10k.stop
rm -f "$STOPFILE"
python3 /home/matin/Desktop/dev/PixelStack-Enterprise/saleor-rust/bench/monitor.py \
  "$SRVPID" "$PGPID" \
  /home/matin/Desktop/dev/PixelStack-Enterprise/saleor-rust/bench/results/bench_10k_telemetry.json \
  "$STOPFILE" &
MONPID=$!

k6 run --summary-export=/home/matin/Desktop/dev/PixelStack-Enterprise/saleor-rust/bench/results/bench_10k_k6.json \
  /home/matin/Desktop/dev/PixelStack-Enterprise/saleor-rust/bench/k6-purchase-10k.js || true

# Cooldown 3s to detect any memory leaks
sleep 3
touch "$STOPFILE"
wait "$MONPID" || true

echo "=== DB INTEGRITY CHECK ==="
docker exec pixelstack_postgres_primary psql -U pixelstack -d saleor_bench -c "
SELECT
  (SELECT count(*) FROM order_order) AS orders,
  (SELECT count(*) FROM order_orderline) AS order_lines,
  (SELECT count(*) FROM warehouse_allocation) AS alloc_rows,
  (SELECT coalesce(sum(quantity_allocated),0) FROM warehouse_allocation) AS alloc_sum,
  (SELECT coalesce(sum(quantity_allocated),0) FROM warehouse_stock) AS stock_alloc_sum,
  (SELECT count(*) FROM warehouse_stock WHERE quantity_allocated > quantity) AS oversold_skus,
  (SELECT count(*) FROM order_order WHERE total_gross_amount <= 10.0) AS bad_total_orders,
  (SELECT count(*) FROM order_order o WHERE NOT EXISTS (SELECT 1 FROM order_orderline l WHERE l.order_id = o.id)) AS empty_orders;
"

kill "$SRVPID" 2>/dev/null || true
wait "$SRVPID" 2>/dev/null || true

python3 - <<'PY'
import json
tel = json.loads(open("/home/matin/Desktop/dev/PixelStack-Enterprise/saleor-rust/bench/results/bench_10k_telemetry.json").read())
k6 = json.loads(open("/home/matin/Desktop/dev/PixelStack-Enterprise/saleor-rust/bench/results/bench_10k_k6.json").read())
m = k6["metrics"]
def gv(name, key="count"):
    return m.get(name, {}).get(key, 0)
orders = gv("orders_completed", "count")
wall = tel["wall_s"]
rs = tel["rust_server"]
pg = tel["postgres_cgroup"]
lg = tel["k6_loadgen"]
print("\n=== HARDWARE-NORMALIZED REPORT ===")
print(f"Host: {tel['host']['cpu_model']} ({tel['host']['logical_cores']} cores, kernel {tel['host']['kernel']})")
print(f"Wall time: {wall:.2f}s | Completed full orders: {int(orders)} ({orders/wall:.2f} orders/s)")
print(f"Errors by step: create={int(gv('err_step_create'))}, addr={int(gv('err_step_addr'))}, deliv={int(gv('err_step_deliv'))}, complete={int(gv('err_step_complete'))}")
print(f"Error kinds: timeout={int(gv('err_timeout'))}, conn={int(gv('err_conn'))}, http={int(gv('err_http'))}, gql={int(gv('err_gql'))}")
print(f"Rust Server CPU: {rs['cpu_s_total']:.2f} CPU-s (user={rs['cpu_user_s']:.2f}s, sys={rs['cpu_sys_s']:.2f}s) | avg {rs['avg_cores_equiv']:.2f} cores ({rs['avg_pct_of_host']:.2f}% of host)")
if orders > 0 and rs['cpu_s_total']:
    print(f"  -> NORMALIZED Rust CPU cost: {rs['cpu_s_total']*1000/orders:.2f} CPU-ms/order | {orders/rs['cpu_s_total']:.2f} orders per CPU-core-sec")
print(f"Rust Server RAM: start={rs['start']['rss_mb']:.1f}MB -> peak_rss={rs['peak_rss_mb']:.1f}MB | kernel_VmHWM={rs['kernel_hwm_mb']:.1f}MB | end={rs['end']['rss_mb']:.1f}MB | swap={rs['peak_swap_mb']:.1f}MB | peak_fds={rs['peak_fds']} | peak_threads={max((s.get('srv_threads',0) for s in tel['samples']), default=0)}")
print(f"Postgres cgroup CPU: {pg['cpu_s_total']:.2f} CPU-s | avg {pg['avg_cores_equiv']:.2f} cores ({pg['avg_pct_of_host']:.2f}% of host)")
if orders > 0 and pg['cpu_s_total']:
    print(f"  -> NORMALIZED PG CPU cost:   {pg['cpu_s_total']*1000/orders:.2f} CPU-ms/order")
print(f"Postgres cgroup RAM: start={pg['start_mem_mb']:.1f}MB -> peak={pg['peak_mem_mb']:.1f}MB | kernel_peak={pg['kernel_peak_mb']:.1f}MB")
print(f"k6 Loadgen: cpu={lg['cpu_s_total']}s | peak_rss={lg['peak_rss_mb']:.1f}MB | kernel_VmHWM={lg['kernel_hwm_mb']:.1f}MB | swap={lg['peak_swap_mb']:.1f}MB")
PY
