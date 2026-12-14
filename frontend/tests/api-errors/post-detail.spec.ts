import { expect, test } from './fixtures';

test('post URL loads its thread and keeps likes in sync with the feed', async ({ page, api }) => {
  api.handlers.set('POST /posts/p1/like', route => {
    const { isLiked } = route.request().postDataJSON();
    api.post.isLiked = isLiked;
    api.post.likesCount = isLiked ? 5 : 4;
    return route.fulfill({ json: { id: 'p1', isLiked, likesCount: api.post.likesCount } });
  });
  await page.goto('/posts/p1');
  const post = page.locator('#post-p1');
  await expect(post.getByText('Parent comment', { exact: true })).toBeVisible();
  await expect(post.getByText('Existing nested reply', { exact: true })).toBeVisible();
  await post.getByRole('button', { name: 'Like', exact: true }).click();
  await expect(post.getByRole('button', { name: 'Liked', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true'
  );
  await page.getByRole('link', { name: 'Back to feed', exact: true }).click();
  await expect(post.getByRole('button', { name: 'Liked', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true'
  );
  await post.getByRole('link', { name: `Open post by ${api.user.name}`, exact: true }).click();
  await expect(page).toHaveURL(/\/posts\/p1$/);
});

test('editing and deleting a post updates the detail page after server confirmation', async ({
  page,
  api,
}) => {
  let deleted = false;
  api.handlers.set('GET /posts/p1', route =>
    deleted
      ? route.fulfill({ status: 404, json: { message: 'Post not found' } })
      : route.fulfill({ json: api.post })
  );
  api.handlers.set('PATCH /posts/p1', route => {
    Object.assign(api.post, route.request().postDataJSON());
    return route.fulfill({ json: api.post });
  });
  api.handlers.set('DELETE /posts/p1', route => {
    deleted = true;
    api.posts = [];
    return route.fulfill({ json: { success: true } });
  });
  await page.goto('/posts/p1');
  await page.getByRole('button', { name: 'Post actions', exact: true }).click();
  await page.getByRole('button', { name: 'Edit post', exact: true }).click();
  const edit = page.getByRole('dialog', { name: 'Edit post', exact: true });
  await edit
    .getByRole('textbox', { name: 'Post content', exact: true })
    .fill('Edited through the detail API');
  await edit.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(edit).toHaveCount(0);
  await expect(page.getByText('Edited through the detail API', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Post actions', exact: true }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await page
    .getByRole('dialog', { name: 'Delete this post?' })
    .getByRole('button', { name: 'Delete post', exact: true })
    .click();
  await expect(page.getByText('Post unavailable', { exact: true })).toBeVisible();
  await expect(page.locator('#post-p1')).toHaveCount(0);
});

test('post reads expose a retry while deleted or private posts use the unavailable state', async ({
  page,
  api,
}) => {
  let ready = false;
  api.handlers.set('GET /posts/p1', route =>
    ready
      ? route.fulfill({ json: api.post })
      : route.fulfill({ status: 503, json: { message: 'Internal service details' } })
  );
  await page.goto('/posts/p1');
  await expect(page.getByRole('alert')).toContainText(
    'Could not load this post. Please try again.'
  );
  await expect(page.getByRole('alert')).not.toContainText('Internal service details');
  ready = true;
  await page.getByRole('alert').getByRole('button').click();
  await expect(page.locator('#post-p1')).toBeVisible();
  api.handlers.set('GET /posts/p1', route =>
    route.fulfill({ status: 404, json: { message: 'Not visible' } })
  );
  await page.getByRole('button', { name: 'Refresh post', exact: true }).click();
  await expect(page.getByText('Post unavailable', { exact: true })).toBeVisible();
  await expect(page.locator('#post-p1')).toHaveCount(0);
});

test('signing in from a protected post link returns to that post', async ({ page, api }) => {
  api.handlers.set('GET /auth/me', route =>
    route.fulfill({ status: 401, json: { message: 'Expired token' } })
  );
  api.handlers.set('POST /auth/login', route =>
    route.fulfill({ json: { user: api.user, token: 'post-login-token' } })
  );
  await page.goto('/posts/p1');
  await expect(page).toHaveURL(/\/login$/);
  await page.getByRole('textbox', { name: 'Email address', exact: true }).fill(api.user.email);
  await page.getByLabel('Password', { exact: true }).fill('secret123');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/posts\/p1$/);
  await expect(page.locator('#post-p1')).toBeVisible();
});

test('a temporary session bootstrap failure preserves the token and can reconnect', async ({
  page,
  api,
}) => {
  let ready = false;
  api.handlers.set('GET /auth/me', route =>
    ready
      ? route.fulfill({ json: api.user })
      : route.fulfill({ status: 503, json: { message: 'Database not ready' } })
  );
  await page.goto('/posts/p1');
  await expect(
    page.getByRole('heading', { name: 'Reconnect to your circle', exact: true })
  ).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('circlo_auth_token'))).toBe(
    'api-test-token'
  );
  ready = true;
  await page.getByRole('alert').getByRole('button').click();
  await expect(page).toHaveURL(/\/posts\/p1$/);
  await expect(page.locator('#post-p1')).toBeVisible();
});

test('an offline saved session can be cleared to sign in with another account', async ({
  page,
  api,
}) => {
  api.handlers.set('GET /auth/me', route => route.abort('connectionfailed'));
  await page.goto('/posts/p1');
  await expect(
    page.getByRole('heading', { name: 'Reconnect to your circle', exact: true })
  ).toBeVisible();
  await page.getByRole('button', { name: 'Sign in with another account', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Sign in to your circle', exact: true })
  ).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('circlo_auth_token'))).toBeNull();
});
