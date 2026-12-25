import http from 'k6/http';
import { Counter, Trend } from 'k6/metrics';
import encoding from 'k6/encoding';

const URL = __ENV.GQL_URL || 'http://127.0.0.1:18199/graphql/';
const CHANNEL = __ENV.CHANNEL || 'default-channel';
const SHIPPING_METHOD_ID = encoding.b64encode('ShippingMethod:1');
const MAX_VARIANT_ID = Number(__ENV.MAX_VARIANT_ID || 10000);
const TIMEOUT = __ENV.REQ_TIMEOUT || '45s';

const ordersCompleted = new Counter('orders_completed');
const errTimeout = new Counter('err_timeout');
const errConn = new Counter('err_conn');
const errHttp = new Counter('err_http');
const errGql = new Counter('err_gql');
const errStep1 = new Counter('err_step_create');
const errStep2 = new Counter('err_step_addr');
const errStep3 = new Counter('err_step_deliv');
const errStep4 = new Counter('err_step_complete');

const tCreate = new Trend('lat_checkout_create', true);
const tAddr = new Trend('lat_shipping_addr', true);
const tDeliv = new Trend('lat_delivery_method', true);
const tComplete = new Trend('lat_checkout_complete', true);
const tFull = new Trend('lat_full_purchase', true);

export const options = {
  noConnectionReuse: false,
  scenarios: {
    ramp_10k: {
      executor: 'ramping-vus',
      startVUs: 100,
      stages: [
        { duration: '15s', target: 1000 },
        { duration: '20s', target: 5000 },
        { duration: '25s', target: 10000 },
        { duration: '30s', target: 10000 },
        { duration: '10s', target: 0 },
      ],
      gracefulRampDown: '10s',
      gracefulStop: '15s',
    },
  },
};

const Q_CREATE = `mutation($i:CheckoutCreateInput!){checkoutCreate(input:$i){checkout{id}errors{code}}}`;
const Q_ADDR = `mutation($id:ID!,$a:AddressInput!){checkoutShippingAddressUpdate(id:$id,shippingAddress:$a){checkout{id}errors{code}}}`;
const Q_DELIV = `mutation($id:ID!,$d:ID!){checkoutDeliveryMethodUpdate(id:$id,deliveryMethodId:$d){checkout{id}errors{code}}}`;
const Q_COMPLETE = `mutation($id:ID!){checkoutComplete(id:$id){order{id number total{gross{amount}}}errors{code}}}`;

const ADDR = {
  firstName: 'L', lastName: 'B', streetAddress1: '1 Main',
  city: 'NEW YORK', postalCode: '10001', country: 'US', countryArea: 'NY', phone: '+12125550199',
};

function post(query, variables) {
  return http.post(
    URL,
    JSON.stringify({ query, variables }),
    { headers: { 'Content-Type': 'application/json' }, timeout: TIMEOUT }
  );
}

function classify(r, stepCounter) {
  stepCounter.add(1);
  if (r.status === 0) {
    const e = String(r.error || '').toLowerCase();
    if (e.includes('timeout') || e.includes('deadline')) errTimeout.add(1);
    else errConn.add(1);
    return;
  }
  if (r.status !== 200) {
    errHttp.add(1);
    return;
  }
  errGql.add(1);
}

export default function () {
  const t0 = Date.now();
  const vid = 1 + Math.floor(Math.random() * MAX_VARIANT_ID);
  const variantGid = encoding.b64encode(`ProductVariant:${vid}`);

  // Step 1: checkoutCreate
  let r = post(Q_CREATE, {
    i: { channel: CHANNEL, email: `u_${__VU}_${__ITER}@b.local`, lines: [{ variantId: variantGid, quantity: 1 }], billingAddress: ADDR },
  });
  if (r.status !== 200) { classify(r, errStep1); return; }
  tCreate.add(r.timings.duration);
  let b;
  try { b = r.json(); } catch (_) { classify(r, errStep1); return; }
  const coId = b?.data?.checkoutCreate?.checkout?.id;
  if (!coId || (b?.data?.checkoutCreate?.errors || []).length > 0) { classify(r, errStep1); return; }

  // Step 2: checkoutShippingAddressUpdate
  r = post(Q_ADDR, { id: coId, a: ADDR });
  if (r.status !== 200) { classify(r, errStep2); return; }
  tAddr.add(r.timings.duration);
  try { b = r.json(); } catch (_) { classify(r, errStep2); return; }
  if (!b?.data?.checkoutShippingAddressUpdate?.checkout?.id || (b?.data?.checkoutShippingAddressUpdate?.errors || []).length > 0) {
    classify(r, errStep2); return;
  }

  // Step 3: checkoutDeliveryMethodUpdate
  r = post(Q_DELIV, { id: coId, d: SHIPPING_METHOD_ID });
  if (r.status !== 200) { classify(r, errStep3); return; }
  tDeliv.add(r.timings.duration);
  try { b = r.json(); } catch (_) { classify(r, errStep3); return; }
  if (!b?.data?.checkoutDeliveryMethodUpdate?.checkout?.id || (b?.data?.checkoutDeliveryMethodUpdate?.errors || []).length > 0) {
    classify(r, errStep3); return;
  }

  // Step 4: checkoutComplete
  r = post(Q_COMPLETE, { id: coId });
  if (r.status !== 200) { classify(r, errStep4); return; }
  tComplete.add(r.timings.duration);
  try { b = r.json(); } catch (_) { classify(r, errStep4); return; }
  const order = b?.data?.checkoutComplete?.order;
  if (order?.id && (b?.data?.checkoutComplete?.errors || []).length === 0) {
    ordersCompleted.add(1);
    tFull.add(Date.now() - t0);
  } else {
    classify(r, errStep4);
  }
}
