import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE = 'http://api.pixelstack.cloud';

export const options = {
  stages: [
    { duration: '30s', target: 20 },
    { duration: '1m', target: 50 },
    { duration: '30s', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<300'],
  },
};

export default function () {
  // Register a new unique user
  const email = `loadtest_${__VU}_${__ITER}@test.com`;
  const registerRes = http.post(
    BASE + '/auth/register',
    JSON.stringify({
      email,
      password: 'LoadTest123!',
      username: `loadtest_${__VU}_${__ITER}`,
      full_name: 'Load Test User',
    }),
    { headers: { 'Content-Type': 'application/json' } }
  );
  check(registerRes, { 'register success': (r) => r.status === 201 || r.status === 200 });

  sleep(0.5);

  // Login
  const loginRes = http.post(
    BASE + '/auth/login',
    JSON.stringify({ email, password: 'LoadTest123!' }),
    { headers: { 'Content-Type': 'application/json' } }
  );
  check(loginRes, { 'login success': (r) => r.status === 200 });
  const token = loginRes.json('accessToken');

  sleep(0.5);

  // Access protected endpoint
  if (token) {
    const walletRes = http.get(BASE + '/wallet', {
      headers: { Authorization: `Bearer ${token}` },
    });
    check(walletRes, { 'wallet 200': (r) => r.status === 200 });
  }

  sleep(1);
}
