// Node 22. Run against the local Compose gateway after seeding the demo accounts.
import assert from 'node:assert/strict';
import { setTimeout as sleep } from 'node:timers/promises';

const base = 'http://127.0.0.1:' + Number(process.env.CIRCLO_PORT || 5000);
const expected = Number(process.env.EXPECT_REPLICAS || 2);
assert(Number.isInteger(expected) && expected > 0);

async function request(path, options = {}, status = 200) {
  const response = await fetch(base + path, { signal: AbortSignal.timeout(10000), ...options });
  assert.equal(response.status, status, path.split('?')[0] + ' returned ' + response.status);
  return response;
}

async function checkReplicas(path, headers = {}, status = 200, validate = () => {}) {
  const hits = new Map();
  // Compose can mark the API healthy before Nginx refreshes Docker DNS.
  const deadline = Date.now() + 12000;
  do {
    if (hits.size) await sleep(1000);
    hits.clear();
    for (let i = 0; i < Math.max(12, expected * 4); i++) {
      const response = await request(path, { headers }, status);
      const id = response.headers.get('x-circlo-instance');
      assert(id, 'Missing instance header. Check the Compose port.');
      hits.set(id, (hits.get(id) || 0) + 1);
      validate(await response.json());
    }
  } while (path === '/api/health' && hits.size < expected && Date.now() < deadline);
  console.log(path.split('?')[0], status, Object.fromEntries(hits));
  assert.equal(hits.size, expected, 'Unexpected replica count');
}

await checkReplicas('/api/health', {}, 200, body => assert.equal(body.status, 'ok'));
const login = await request('/api/auth/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: 'noah@example.com', password: 'user123' }),
});
const { token, user } = await login.json();
assert(token && user?.id);
const headers = { Authorization: 'Bearer ' + token };
await checkReplicas('/api/auth/me', headers, 200, body => assert.equal(body.id, user.id));

// Engine.IO polling crosses independent HTTP requests. Verify affinity and Redis presence.
const polling = '/socket.io/?EIO=4&transport=polling';
const opened = await (await request(polling)).text();
assert.equal(opened[0], '0');
const session = polling + '&sid=' + encodeURIComponent(JSON.parse(opened.slice(1)).sid);
const send = body => request(session, { method: 'POST', body });
let socket;
try {
  await send('40' + JSON.stringify({ token }));
  let events = '';
  for (let i = 0; i < 4 && !events.includes('presence:online_users'); ++i) {
    events += await (await request(session)).text();
  }
  assert(events.includes('40{') && events.includes('presence:online_users'), 'Socket.IO handshake failed');
  await checkReplicas('/api/presence?userIds=' + user.id, headers, 200,
    body => assert.equal(body.statuses[user.id].online, true));

  // Probe the existing Engine.IO session, then request an acknowledgement over WebSocket.
  socket = new WebSocket(base.replace('http:', 'ws:') + session.replace('polling', 'websocket'));
  const reply = await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('WebSocket upgrade timeout')), 5000);
    socket.onopen = () => socket.send('2probe');
    socket.onerror = () => reject(new Error('WebSocket upgrade failed'));
    socket.onmessage = ({ data }) => {
      if (data === '3probe') {
        socket.send('5');
        socket.send('421' + JSON.stringify(['presence:check', [user.id]]));
      } else if (data.startsWith('431')) {
        clearTimeout(timeout);
        resolve(data.slice(3));
      }
    };
  });
  assert.equal(JSON.parse(reply)[0].data[user.id].online, true);
} finally {
  if (socket) socket.close();
  else await send('1');
}

await request('/api/auth/logout', { method: 'POST', headers });
await checkReplicas('/api/auth/me', headers, 401);
console.log('OK: routing, polling, WebSocket upgrade, shared presence and logout');
