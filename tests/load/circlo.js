import http from 'k6/http';
import { check, fail, sleep } from 'k6';
import { Counter, Trend } from 'k6/metrics';

// The gateway is reachable only on the Compose network from this test container.
const base = 'http://gateway/api';
const vus = Number(__ENV.VUS || 20);
const pause = Number(__ENV.PAUSE || 1);
const latency = new Trend('read_latency', true);
const reads = new Counter('api_reads');
const throttled = new Counter('throttled');

export const options = {
  vus,
  duration: __ENV.DURATION || '30s',
  thresholds: {
    api_reads: ['count>0'],
    checks: ['rate>0.99'],
    read_latency: ['p(95)<' + Number(__ENV.P95_MS || 1500)],
    http_req_failed: ['rate<0.01'],
    throttled: ['count==0'],
  },
};

export function setup() {
  const login = http.post(base + '/auth/login',
    JSON.stringify({ email: 'user@circlo.vn', password: 'user123' }),
    { headers: { 'Content-Type': 'application/json' } });
  if (login.status !== 200) fail('Demo login failed. Run docker compose exec api npm run seed');
  const headers = {
    Authorization: 'Bearer ' + login.json('token'),
    'Content-Type': 'application/json',
  };
  const ids = [];
  // Populate a non-empty, private feed through the real transaction path.
  for (let i = 0; i < 10; i++) {
    const post = http.post(base + '/posts',
      JSON.stringify({ content: 'Circlo k6 ' + i, privacy: 'PRIVATE' }), { headers });
    if (post.status !== 201 || !post.json('id')) {
      teardown({ headers, ids });
      fail('Could not prepare test posts (' + post.status + ')');
    }
    ids.push(post.json('id'));
  }
  return { headers, ids, userId: login.json('user.id') };
}

export default function ({ headers, userId }) {
  // Stagger clients so a larger VU count does not imply a synchronized login burst.
  if (__ITER === 0) sleep(Math.random() * pause);
  const feed = (__VU + __ITER) % 2 === 0;
  const path = feed ? '/posts/feed?page=1&limit=10' : '/auth/me';
  const response = http.get(base + path, { headers, timeout: '10s' });
  const tags = { endpoint: feed ? 'feed' : 'me' };
  latency.add(response.timings.duration, tags);
  reads.add(1, tags);
  throttled.add(response.status === 429 ? 1 : 0);
  check(response, {
    'read succeeds with expected data': r => r.status === 200 &&
      !!r.headers['X-Circlo-Instance'] &&
      (feed ? r.json('data').length === 10 : r.json('id') === userId),
  });
  sleep(pause);
}

export function teardown({ headers, ids }) {
  for (const id of ids) {
    const result = http.del(base + '/posts/' + id, null, { headers, tags: { name: 'cleanup' } });
    check(result, { 'test post removed': r => r.status === 200 });
  }
}
