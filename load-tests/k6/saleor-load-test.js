import http from 'k6/http';
import { check, sleep } from 'k6';

const SALEOR = 'http://api-saleor.pixelstack.cloud/graphql/';

const PRODUCTS_QUERY = JSON.stringify({
  query: `{
    products(first: 20, channel: "default-channel") {
      edges {
        node {
          id
          name
          slug
          thumbnail { url }
          pricing { priceRange { start { gross { amount currency } } } }
        }
      }
    }
  }`,
});

export const options = {
  stages: [
    { duration: '30s', target: 20 },
    { duration: '2m', target: 50 },
    { duration: '30s', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<600'],
  },
};

export default function () {
  const res = http.post(SALEOR, PRODUCTS_QUERY, {
    headers: { 'Content-Type': 'application/json' },
  });
  check(res, {
    'graphql 200': (r) => r.status === 200,
    'no graphql errors': (r) => !r.json('errors'),
  });
  sleep(1);
}
