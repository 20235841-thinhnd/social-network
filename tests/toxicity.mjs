// Requires the seeded local Docker cluster. Create only a private post and clean up our own data.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const base = 'http://127.0.0.1:' + Number(process.env.CIRCLO_PORT || 5000) + '/api';
async function request(path, token, method = 'GET', data, status = 200) {
  const response = await fetch(base + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: JSON.stringify(data),
  });
  assert(response.headers.has('x-circlo-instance'), 'Use the local Compose gateway');
  assert.equal(response.status, status, method + ' ' + path + ' returned ' + response.status);
  return response.json();
}

await request('/health');
const { token: user } = await request('/auth/login', null, 'POST', {
  email: 'user@circlo.vn', password: 'user123',
});
const { token: admin } = await request('/auth/login', null, 'POST', {
  email: 'admin@circlo.vn', password: 'admin123',
});
const marker = randomUUID();
const flagged = kind => request('/admin/' + kind + '?aiFlagged=true&status=PUBLISHED&q=' + marker, admin);
const post = await request('/posts', user, 'POST', {
  content: marker + '. Mày đúng là đồ ngu!', privacy: 'PRIVATE', aiFlagged: false,
}, 201);
try {
  assert(!('aiFlagged' in post));
  await request('/admin/posts?aiFlagged=true', user, 'GET', undefined, 403);
  const matches = await flagged('posts');
  assert.equal(matches.total, 1);
  assert.equal(matches.items[0].id, post.id);
  assert.equal(matches.items[0].aiFlagged, true);
  assert.equal(matches.items[0].reportsCount, 0);

  const path = '/posts/' + post.id + '/comments';
  const comment = await request(path, user, 'POST', {
    content: marker + '. Cảm ơn bạn rất nhiều.', aiFlagged: true,
  }, 201);
  const reply = await request(path, user, 'POST', {
    content: marker + '. Tao sẽ đánh mày!', parentId: comment.id,
  }, 201);
  assert(!('aiFlagged' in reply));
  const comments = await flagged('comments');
  assert.equal(comments.total, 1);
  assert.equal(comments.items[0].id, reply.id);
  assert.equal(comments.items[0].isReply, true);

  await request('/comments/' + reply.id, user, 'PATCH', { content: marker + '. Mình xin lỗi.' });
  assert.equal((await flagged('comments')).total, 0);
  await request('/comments/' + comment.id, user, 'PATCH', { content: marker + '. Mày ngu quá!' });
  assert.equal((await flagged('comments')).items[0].id, comment.id);
  await request('/posts/' + post.id, user, 'PATCH', { content: marker + '. Chào mọi người!' });
  assert.equal((await flagged('posts')).total, 0);
  console.log('OK: private post, comment, reply, edits, admin filter, access control');
} finally {
  await request('/posts/' + post.id, user, 'DELETE');
}
