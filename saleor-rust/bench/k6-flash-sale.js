import http from 'k6/http';
import { Counter, Trend } from 'k6/metrics';
import encoding from 'k6/encoding';

// Flash-sale hot-SKU contention test:
// 200 concurrent buyers all try to buy 1 unit of ProductVariant:10001 (exact stock = 100).
// Every buyer prepares a checkout BEFORE the synchronized barrier?
// Here all 200 run concurrently with checkoutCreate + checkoutComplete on the exact same SKU.
const URL = __ENV.GQL_URL || 'http://127.0.0.1:18199/graphql/';
const CHANNEL = __ENV.CHANNEL || 'default-channel';
const HOT_VARIANT_GID = encoding.b64encode(`ProductVariant:${__ENV.HOT_VARIANT_ID || 10001}`);
const SHIPPING_METHOD_ID = encoding.b64encode('ShippingMethod:1');

const bought = new Counter('flash_orders_minted');
const rejectedStock = new Counter('flash_rejected_insufficient_stock');
const otherErrors = new Counter('flash_other_errors');
const tComplete = new Trend('flash_complete_ms', true);

export const options = {
  scenarios: {
    flash_drop: {
      executor: 'per-vu-iterations',
      vus: Number(__ENV.BUYERS || 200),
      iterations: 1,
      maxDuration: '60s',
    },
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
    checkout { id }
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
    checkout { id }
    errors { field code message }
  }
}`;

const Q_COMPLETE = `mutation($id: ID!) {
  checkoutComplete(id: $id) {
    order { id number }
    errors { field code message }
  }
}`;

export default function () {
  const email = `flash_${__VU}@bench.local`;
  let r = gql(Q_CREATE, {
    input: {
      channel: CHANNEL,
      email,
      lines: [{ variantId: HOT_VARIANT_GID, quantity: 1 }],
      billingAddress: {
        firstName: 'Flash', lastName: 'Buyer', streetAddress1: '1 Drop Way',
        city: 'NEW YORK', postalCode: '10001', country: 'US', countryArea: 'NY', phone: '+12125550101',
      },
    },
  });
  let body = r.json();
  const cErrs = body?.data?.checkoutCreate?.errors || [];
  const coId = body?.data?.checkoutCreate?.checkout?.id;
  if (!coId) {
    if (cErrs.some((e) => (e.code || '').includes('INSUFFICIENT_STOCK'))) rejectedStock.add(1);
    else otherErrors.add(1);
    return;
  }

  gql(Q_ADDR, {
    id: coId,
    addr: {
      firstName: 'Flash', lastName: 'Buyer', streetAddress1: '1 Drop Way',
      city: 'NEW YORK', postalCode: '10001', country: 'US', countryArea: 'NY', phone: '+12125550101',
    },
  });
  gql(Q_DELIV, { id: coId, dm: SHIPPING_METHOD_ID });

  r = gql(Q_COMPLETE, { id: coId });
  tComplete.add(r.timings.duration);
  body = r.json();
  const orderId = body?.data?.checkoutComplete?.order?.id;
  const errs = body?.data?.checkoutComplete?.errors || [];
  if (orderId && errs.length === 0) {
    bought.add(1);
  } else if (errs.some((e) => (e.code || '').includes('INSUFFICIENT_STOCK') || (e.message || '').toLowerCase().includes('stock'))) {
    rejectedStock.add(1);
  } else {
    otherErrors.add(1);
    console.log(`UNEXPECTED vu=${__VU}: ${JSON.stringify(body).slice(0, 300)}`);
  }
}
