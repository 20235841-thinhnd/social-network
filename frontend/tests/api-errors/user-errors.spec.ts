import { deferred, expect, test, upload } from './fixtures';

test('failed post retains draft and image, locks pending edits, and retries once', async ({
  page,
  api,
}) => {
  const pending = deferred();
  const payloads: { content: string; mediaId?: string }[] = [];
  api.handlers.set('POST /posts', async route => {
    const input = route.request().postDataJSON();
    payloads.push(input);
    if (payloads.length === 1) {
      await pending.promise;
      await route.fulfill({ status: 400, json: { message: 'This draft could not be accepted.' } });
      return;
    }
    const created = { ...api.post, ...input, id: 'created', comments: [], commentsCount: 0 };
    api.posts = [created, api.post];
    await route.fulfill({ json: created });
  });
  await page.goto('/');
  const draft = page.getByPlaceholder("What's happening, Noah?");
  const composer = page.locator('section').filter({ has: draft });
  await draft.fill('Retain this draft when the API fails');
  await composer.locator('input[type=file]').setInputFiles(upload);
  const preview = composer.getByRole('img', { name: 'Post upload preview' });
  await expect(preview).toBeVisible();
  const previewUrl = await preview.getAttribute('src');
  const submit = composer.getByRole('button', { name: 'Post', exact: true });
  await submit.click();
  await expect.poll(() => payloads.length).toBe(1);
  await expect(submit).toBeDisabled();
  await expect(draft).toBeDisabled();
  await expect(composer.getByRole('button', { name: 'Photo', exact: true })).toBeDisabled();
  await submit.dispatchEvent('click');
  expect(payloads).toHaveLength(1);
  pending.resolve();
  await expect(composer.getByRole('alert')).toContainText('This draft could not be accepted.');
  await expect(draft).toHaveValue('Retain this draft when the API fails');
  await expect(preview).toHaveAttribute('src', previewUrl!);
  await expect(submit).toBeEnabled();
  await submit.click();
  await expect(draft).toHaveValue('');
  await expect(preview).toHaveCount(0);
  await expect(composer.getByRole('alert')).toHaveCount(0);
  await expect(
    page.getByText('Retain this draft when the API fails', { exact: true })
  ).toBeVisible();
  expect(payloads).toHaveLength(2);
  expect(payloads[1]).toEqual(payloads[0]);
  expect(payloads[0].mediaId).toBe('uploaded-media');
});

test('like server failure shows a friendly message without changing liked state or counts', async ({
  page,
  api,
}) => {
  const pending = deferred();
  let requests = 0;
  api.handlers.set('POST /posts/p1/like', async route => {
    requests++;
    await pending.promise;
    await route.fulfill({
      status: 500,
      json: { message: 'SQL internal error: database unavailable' },
    });
  });
  await page.goto('/');
  const post = page
    .locator('section')
    .filter({ has: page.getByText(api.post.content, { exact: true }) });
  const like = post.getByRole('button', { name: /^Like(d)?$/ });
  await like.click();
  await expect.poll(() => requests).toBe(1);
  await expect(like).toBeDisabled();
  pending.resolve();
  await expect(post.getByRole('alert')).toContainText(/like/i);
  await expect(post.getByRole('alert')).not.toContainText('SQL internal error');
  await expect(like).toBeEnabled();
  await expect(post.getByText('4 likes', { exact: true })).toBeVisible();
  await expect(post.getByRole('button', { name: 'Liked', exact: true })).toHaveCount(0);
  expect(requests).toBe(1);
});

test('failed comments and replies to nested comments retain their own draft without rejection', async ({
  page,
  api,
}) => {
  const payloads: { content: string; parentId?: string }[] = [];
  api.handlers.set('POST /posts/p1/comments', async route => {
    const input = route.request().postDataJSON();
    payloads.push(input);
    await route.fulfill({
      status: 400,
      json: {
        message: input.parentId
          ? 'Reply was rejected. Please try again.'
          : 'Comment was rejected. Please try again.',
      },
    });
  });
  await page.goto('/');
  const post = page
    .locator('section')
    .filter({ has: page.getByText(api.post.content, { exact: true }) });
  await post.getByRole('button', { name: 'Comment', exact: true }).click();
  const comment = post.getByPlaceholder(/^Write a comment/);
  await comment.fill('Keep my comment');
  await post.getByRole('button', { name: 'Send comment', exact: true }).click();
  await expect(post.getByRole('alert').filter({ hasText: 'Comment was rejected.' })).toBeVisible();
  await expect(comment).toHaveValue('Keep my comment');
  await post.getByRole('button', { name: 'Reply', exact: true }).nth(1).click();
  const reply = post.getByRole('textbox', { name: /^Write a reply/ });
  await reply.fill('Keep my nested reply');
  await post.getByRole('button', { name: 'Send reply', exact: true }).click();
  await expect(post.getByRole('alert').filter({ hasText: 'Reply was rejected.' })).toBeVisible();
  await expect(reply).toHaveValue('Keep my nested reply');
  await expect(comment).toHaveValue('Keep my comment');
  expect(payloads).toEqual([
    { content: 'Keep my comment' },
    { content: 'Keep my nested reply', parentId: 'r1' },
  ]);
});

test('edit and delete failures keep dialogs open, retain content, and lock dismissal while pending', async ({
  page,
  api,
}) => {
  const pending = deferred();
  let editRequests = 0;
  api.handlers.set('PATCH /posts/p1', async route => {
    editRequests++;
    expect(route.request().postDataJSON()).toEqual({ content: 'Keep the edited post draft' });
    await pending.promise;
    await route.fulfill({ status: 500, json: { message: 'Internal database trace' } });
  });
  api.handlers.set('DELETE /posts/p1', async route => {
    await route.fulfill({
      status: 400,
      json: { message: 'This post cannot be deleted right now.' },
    });
  });
  await page.goto('/');
  const post = page
    .locator('section')
    .filter({ has: page.getByText(api.post.content, { exact: true }) });
  await post.getByRole('button', { name: 'Post actions' }).click();
  await post.getByRole('button', { name: 'Edit post', exact: true }).click();
  const edit = page.getByRole('dialog', { name: 'Edit post', exact: true });
  await edit.locator('textarea').fill('Keep the edited post draft');
  await edit.getByRole('button', { name: 'Save changes' }).click();
  await expect.poll(() => editRequests).toBe(1);
  await expect(edit.locator('textarea')).toBeDisabled();
  await expect(edit.getByRole('button', { name: 'Cancel', exact: true })).toBeDisabled();
  await expect(edit.getByRole('button', { name: 'Close', exact: true })).toBeDisabled();
  await page.keyboard.press('Escape');
  await page.mouse.click(2, 2);
  await expect(edit).toBeVisible();
  pending.resolve();
  await expect(edit.getByRole('alert')).toBeVisible();
  await expect(edit.getByRole('alert')).not.toContainText('Internal database trace');
  await expect(edit.locator('textarea')).toHaveValue('Keep the edited post draft');
  await expect(edit.getByRole('button', { name: 'Save changes' })).toBeEnabled();
  await edit.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(post.getByText(api.post.content, { exact: true })).toBeVisible();
  await post.getByRole('button', { name: 'Post actions' }).click();
  await post.getByRole('button', { name: 'Delete', exact: true }).click();
  const remove = page.getByRole('dialog', { name: 'Delete this post?', exact: true });
  await remove.getByRole('button', { name: 'Delete post', exact: true }).click();
  await expect(remove.getByRole('alert')).toContainText('This post cannot be deleted right now.');
  await expect(remove).toBeVisible();
  await expect(remove.getByRole('button', { name: 'Delete post', exact: true })).toBeEnabled();
  await expect(post.getByText(api.post.content, { exact: true })).toBeVisible();
});

test('profile save failure preserves fields and selected images, then retries the same payload', async ({
  page,
  api,
}) => {
  const pending = deferred();
  const payloads: Record<string, unknown>[] = [];
  api.handlers.set('PATCH /users/me', async route => {
    const input = route.request().postDataJSON();
    payloads.push(input);
    if (payloads.length === 1) {
      await pending.promise;
      await route.fulfill({ status: 400, json: { message: 'This name cannot be used.' } });
      return;
    }
    api.user = { ...api.user, ...input };
    await route.fulfill({ json: api.user });
  });
  await page.goto('/profile/edit');
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Noah Retained');
  await expect(page.getByRole('textbox', { name: 'Username', exact: true })).toHaveAttribute(
    'readonly',
    ''
  );
  await page.getByRole('textbox', { name: 'Bio', exact: true }).fill('Preserve my bio');
  await expect(page.getByRole('textbox', { name: 'Location', exact: true })).toHaveCount(0);
  await page.locator('input[type=file]').nth(0).setInputFiles(upload);
  const cover = page.getByRole('img', { name: 'Cover preview', exact: true });
  await expect(cover).toBeVisible();
  await expect(page.locator('input[type=file]').nth(1)).toBeEnabled();
  await page.locator('input[type=file]').nth(1).setInputFiles(upload);
  const avatar = page.getByRole('img', { name: "Noah Retained's avatar", exact: true });
  await expect(cover).toBeVisible();
  await expect(avatar).toBeVisible();
  const coverUrl = await cover.getAttribute('src');
  const avatarUrl = await avatar.getAttribute('src');
  const submit = page.locator('button[type=submit]');
  await submit.click();
  await expect.poll(() => payloads.length).toBe(1);
  for (const label of ['Name', 'Username', 'Bio']) {
    await expect(page.getByRole('textbox', { name: label, exact: true })).toBeDisabled();
  }
  await expect(submit).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Cancel', exact: true })).toBeDisabled();
  await expect(page.locator('input[type=file]').nth(0)).toBeDisabled();
  await expect(page.locator('input[type=file]').nth(1)).toBeDisabled();
  pending.resolve();
  await expect(page.getByRole('alert')).toContainText('This name cannot be used.');
  await expect(page).toHaveURL(/\/profile\/edit$/);
  await expect(page.getByRole('textbox', { name: 'Name', exact: true })).toHaveValue(
    'Noah Retained'
  );
  await expect(page.getByRole('textbox', { name: 'Username', exact: true })).toHaveValue('noah');
  await expect(page.getByRole('textbox', { name: 'Bio', exact: true })).toHaveValue(
    'Preserve my bio'
  );
  await expect(page.getByRole('textbox', { name: 'Location', exact: true })).toHaveCount(0);
  await expect(cover).toHaveAttribute('src', coverUrl!);
  await expect(avatar).toHaveAttribute('src', avatarUrl!);
  await submit.click();
  await expect(page).toHaveURL(/\/profile\/u2$/);
  await expect(page.getByRole('heading', { name: 'Noah Retained', exact: true })).toBeVisible();
  expect(payloads).toHaveLength(2);
  expect(payloads[1]).toEqual(payloads[0]);
  expect(payloads[0]).not.toHaveProperty('username');
  expect(payloads[0]).not.toHaveProperty('location');
});

test('a network failure loading the feed shows a retry action and recovers', async ({
  page,
  api,
}) => {
  let requests = 0;
  let failing = true;
  api.handlers.set('GET /posts/feed', async route => {
    requests++;
    if (failing) return route.abort('failed');
    return route.fulfill({
      json: { data: api.posts, meta: { page: 1, limit: 3, total: 1, hasMore: false } },
    });
  });
  await page.goto('/');
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByRole('alert')).not.toContainText('Network Error');
  failing = false;
  await page.getByRole('button', { name: /try again|retry/i }).click();
  await expect(page.getByText(api.post.content, { exact: true })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(requests).toBeGreaterThanOrEqual(3);
});

test('loading more failure keeps the first feed page and retries only the missing page', async ({
  page,
  api,
}) => {
  // Exercise the manual fallback independently from automatic scrolling.
  await page.addInitScript(() => {
    Object.defineProperty(window, 'IntersectionObserver', { value: undefined, configurable: true });
  });
  const requestedPages: number[] = [];
  let failing = true;
  const second = { ...api.post, id: 'p2', content: 'A post on the second page' };
  api.handlers.set('GET /posts/feed', async route => {
    const pageNumber = Number(new URL(route.request().url()).searchParams.get('page'));
    requestedPages.push(pageNumber);
    if (pageNumber === 2 && failing) {
      return route.fulfill({ status: 500, json: { message: 'Internal feed exception' } });
    }
    return route.fulfill({
      json: {
        data: pageNumber === 1 ? [api.post] : [second],
        meta: { page: pageNumber, limit: 3, total: 2, hasMore: pageNumber === 1 },
      },
    });
  });
  await page.goto('/');
  await expect(page.getByText(api.post.content, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Load more posts', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText(/load more/i);
  await expect(page.getByRole('alert')).not.toContainText('Internal feed exception');
  await expect(page.getByText(api.post.content, { exact: true })).toBeVisible();
  failing = false;
  await page.getByRole('button', { name: /try again|retry/i }).click();
  await expect(page.getByText(second.content, { exact: true })).toBeVisible();
  await expect(page.getByText(api.post.content, { exact: true })).toHaveCount(1);
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Load more posts', exact: true })).toHaveCount(0);
  expect(requestedPages.filter(pageNumber => pageNumber === 1)).toHaveLength(1);
  expect(requestedPages.at(-1)).toBe(2);
});

test('followers loading failure retries without an empty state and rate-limited follow stays unchanged', async ({
  page,
  api,
}) => {
  let failing = true;
  const pending = deferred();
  let followRequests = 0;
  api.handlers.set('GET /users/u2/followers', async route => {
    if (failing) {
      return route.fulfill({ status: 500, json: { message: 'Internal connections exception' } });
    }
    return route.fulfill({ json: [api.person] });
  });
  api.handlers.set('POST /users/u3/follow', async route => {
    followRequests++;
    await pending.promise;
    return route.fulfill({ status: 429, json: { message: 'Internal rate limiter detail' } });
  });
  await page.goto('/profile/u2/followers');
  await expect(page.getByRole('alert')).toContainText(/load followers/i);
  await expect(page.getByText('No followers yet', { exact: true })).toHaveCount(0);
  failing = false;
  await page.getByRole('button', { name: /try again|retry/i }).click();
  await expect(page.getByText(api.person.name, { exact: true })).toBeVisible();
  const follow = page.getByRole('button', { name: /^Follow(ing)?$/ });
  await follow.click();
  await expect.poll(() => followRequests).toBe(1);
  await expect(follow).toBeDisabled();
  pending.resolve();
  await expect(page.getByRole('alert')).toContainText(
    'Too many requests. Wait a moment and try again.'
  );
  await expect(page.getByRole('alert')).not.toContainText('Internal rate limiter detail');
  await expect(follow).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Following', exact: true })).toHaveCount(0);
  expect(followRequests).toBe(1);
});

test('a protected publish session error clears the session and returns to sign in', async ({
  page,
  api,
}) => {
  api.handlers.set('POST /posts', route =>
    route.fulfill({ status: 401, json: { message: 'Internal authentication detail' } })
  );
  await page.goto('/');
  const draft = page.getByPlaceholder("What's happening, Noah?");
  const composer = page.locator('section').filter({ has: draft });
  await draft.fill('Preserve this draft after my session expires');
  await page.evaluate(() => {
    FileReader.prototype.readAsDataURL = function () {
      this.dispatchEvent(new ProgressEvent('error'));
    };
  });
  await composer.locator('input[type=file]').setInputFiles(upload);
  await expect(composer.getByRole('alert')).toContainText('Could not read this image.');
  await composer.getByRole('button', { name: 'Post', exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { name: 'Sign in to your circle' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('circlo_auth_token'))).toBeNull();
  await expect(page.locator('body')).not.toContainText('Internal authentication detail');
});
