import grpc from 'k6/net/grpc';
import { Counter, Trend } from 'k6/metrics';

const ADDR = __ENV.GRPC_ADDR || '127.0.0.1:51299';
const CHANNEL = __ENV.CHANNEL || 'default-channel';
const MAX_VARIANT_ID = Number(__ENV.MAX_VARIANT_ID || 10000);

const ordersCompleted = new Counter('grpc_orders_completed');
const ordersFailed = new Counter('grpc_orders_failed');
const tCreate = new Trend('grpc_create_ms', true);
const tAdd = new Trend('grpc_add_lines_ms', true);
const tComplete = new Trend('grpc_complete_ms', true);
const tFull = new Trend('grpc_full_purchase_ms', true);

const client = new grpc.Client();
client.load(['../crates/proto/proto'], 'common.proto', 'checkout.proto');

export const options = {
  vus: Number(__ENV.VUS || 200),
  duration: __ENV.DURATION || '45s',
};

export default function () {
  if (!globalThis.__connected) {
    client.connect(ADDR, { plaintext: true, timeout: '15s' });
    globalThis.__connected = true;
  }
  const t0 = Date.now();
  const vid = String(1 + Math.floor(Math.random() * MAX_VARIANT_ID));

  let res = client.invoke('rustygod.checkout.CheckoutService/CreateCheckout', {
    channel: CHANNEL,
    email: `grpc_${__VU}_${__ITER}@bench.local`,
  });
  tCreate.add(Date.now() - t0);
  if (!res || res.status !== grpc.StatusOK || !res.message?.checkout?.id || (res.message?.errors || []).length > 0) {
    ordersFailed.add(1);
    return;
  }
  const coId = res.message.checkout.id;

  const t1 = Date.now();
  res = client.invoke('rustygod.checkout.CheckoutService/AddLines', {
    checkout_id: coId,
    lines: [{ variant_id: vid, quantity: 1 }],
  });
  tAdd.add(Date.now() - t1);
  if (!res || res.status !== grpc.StatusOK || (res.message?.errors || []).length > 0) {
    ordersFailed.add(1);
    return;
  }

  const t2 = Date.now();
  res = client.invoke('rustygod.checkout.CheckoutService/CompleteCheckout', {
    checkout_id: coId,
  });
  tComplete.add(Date.now() - t2);
  if (res && res.status === grpc.StatusOK && (res.message?.orderId || res.message?.order_id) && (res.message?.errors || []).length === 0) {
    ordersCompleted.add(1);
    tFull.add(Date.now() - t0);
  } else {
    ordersFailed.add(1);
  }
}
