import http from 'k6/http';
import { check } from 'k6';
import { Counter, Trend } from 'k6/metrics';
import encoding from 'k6/encoding';

const URL = __ENV.GQL_URL || 'http://127.0.0.1:18199/graphql/';
const CHANNEL = __ENV.CHANNEL || 'default-channel';
const SHIPPING_METHOD_ID = encoding.b64encode('ShippingMethod:1');
const MAX_VARIANT_ID = Number(__ENV.MAX_VARIANT_ID || 10000);

const ordersCompleted = new Counter('orders_completed');
const ordersFailed = new Counter('orders_failed');
const tCreate = new Trend('lat_checkout_create', true);
const tAddr = new Trend('lat_shipping_addr', true);
const tDeliv = new Trend('lat_delivery_method', true);
const tComplete = new Trend('lat_checkout_complete', true);
const tFullFlow = new Trend('lat_full_purchase', true);

export const options = {
  scenarios: {
    ramp_buyers: {
      executor: 'ramping-vus',
      startVUs: 10,
      stages: [
        { duration: '15s', target: 25 },
        { duration: '20s', target: 50 },
        { duration: '20s', target: 100 },
        { duration: '20s', target: 150 },
        { duration: '20s', target: 200 },
        { duration: '10s', target: 0 },
      ],
      gracefulRampDown: '5s',
    },
  },
  thresholds: {
    orders_completed: ['count>0'],
  },
};

function gql(query, variables) {
  return http.post(
    URL,
    JSON.stringify({ query, variables }),
    { headers: { 'Content-Type': 'application/json' }, timeout: '30s' }
  );
}

const Q_CREATE = `mutation($input: CheckoutCreateInput!) {
  checkoutCreate(input: $input) {
    checkout { id totalPrice { gross { amount } } }
    errors { field code message }
  }
}`;

const Q_ADDR = `mutation($id: ID!, $addr: AddressInput!) {
  checkoutShippingAddressUpdate(id: $id, shippingAddress: $addr) {
    checkout { id }
    errors { field code message }
  }
}`;

const Q_DELIV = `mutation($id: ID!, $dm: ID!) {
  checkoutDeliveryMethodUpdate(id: $id, deliveryMethodId: $dm) {
    checkout { id totalPrice { gross { amount } } }
    errors { field code message }
  }
}`;

const Q_COMPLETE = `mutation($id: ID!) {
  checkoutComplete(id: $id) {
    order { id number status total { gross { amount } } }
    errors { field code message }
  }
}`;

export default function () {
  const flowStart = Date.now();
  const vid = 1 + Math.floor(Math.random() * MAX_VARIANT_ID);
  const variantGid = encoding.b64encode(`ProductVariant:${vid}`);
  const email = `buyer_${__VU}_${__ITER}@bench.local`;

  // 1) checkoutCreate
  let r = gql(Q_CREATE, {
    input: {
      channel: CHANNEL,
      email,
      lines: [{ variantId: variantGid, quantity: 1 }],
      billingAddress: {
        firstName: 'Load',
        lastName: 'Buyer',
        streetAddress1: '742 Evergreen Terrace',
        city: 'NEW YORK',
        postalCode: '10001',
        country: 'US',
        countryArea: 'NY',
        phone: '+12125550199',
      },
    },
  });
  tCreate.add(r.timings.duration);
  let body;
  try { body = r.json(); } catch (_) { ordersFailed.add(1); return; }
  const co = body?.data?.checkoutCreate?.checkout;
  if (!co?.id || (body?.data?.checkoutCreate?.errors || []).length > 0) {
    ordersFailed.add(1);
    return;
  }
  const coId = co.id;

  // 2) checkoutShippingAddressUpdate
  r = gql(Q_ADDR, {
    id: coId,
    addr: {
      firstName: 'Load',
      lastName: 'Buyer',
      streetAddress1: '742 Evergreen Terrace',
      city: 'NEW YORK',
      postalCode: '10001',
      country: 'US',
      countryArea: 'NY',
      phone: '+12125550199',
    },
  });
  tAddr.add(r.timings.duration);
  try { body = r.json(); } catch (_) { ordersFailed.add(1); return; }
  if ((body?.data?.checkoutShippingAddressUpdate?.errors || []).length > 0 || !body?.data?.checkoutShippingAddressUpdate?.checkout?.id) {
    ordersFailed.add(1);
    return;
  }

  // 3) checkoutDeliveryMethodUpdate
  r = gql(Q_DELIV, { id: coId, dm: SHIPPING_METHOD_ID });
  tDeliv.add(r.timings.duration);
  try { body = r.json(); } catch (_) { ordersFailed.add(1); return; }
  if ((body?.data?.checkoutDeliveryMethodUpdate?.errors || []).length > 0 || !body?.data?.checkoutDeliveryMethodUpdate?.checkout?.id) {
    ordersFailed.add(1);
    return;
  }

  // 4) checkoutComplete (atomic stock decrement + order mint)
  r = gql(Q_COMPLETE, { id: coId });
  tComplete.add(r.timings.duration);
  try { body = r.json(); } catch (_) { ordersFailed.add(1); return; }
  const order = body?.data?.checkoutComplete?.order;
  const ok = check(body, {
    'order minted': () => Boolean(order?.id) && (body?.data?.checkoutComplete?.errors || []).length === 0,
  });
  if (ok) {
    ordersCompleted.add(1);
    tFullFlow.add(Date.now() - flowStart);
  } else {
    ordersFailed.add(1);
  }
}
