-- 0034: finalizer/reconciliation scan index
-- The 3s finalizer + 5min reconciler scan orders by
-- (payment_status, saleor_order_id, created_at) every cycle per shop.
-- Without this partial index each cycle seq-scans + JSON-filters the whole
-- orders table — the query that kills the backend at 10 shops. The partial
-- predicate mirrors the scan WHERE exactly, so the index stays tiny
-- (only paid-but-unfinalized rows) and lookups are index-only range scans.
CREATE INDEX IF NOT EXISTS "idx_orders_finalizer_scan"
  ON "orders" ("payment_status", "created_at")
  WHERE "payment_status" = 'paid'
    AND ("saleor_order_id" IS NULL OR "saleor_order_id" = '' OR "saleor_order_id" = 'pending');
