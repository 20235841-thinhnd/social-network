import { deferred, expect, test, upload } from './fixtures';

for (const flow of ['post', 'profile'] as const) {
  test(`a pending ${flow} upload cannot write data after logout`, async ({ page, api }) => {
    const pending = deferred();
    let uploadStarted = false;
    let writes = 0;
    api.handlers.set('POST /media/upload', async route => {
      uploadStarted = true;
      await pending.promise;
      return route.fulfill({
        status: 201,
        json: {
          secure_url: 'https://media.example.com/avatar.png',
          resourceType: 'image',
          mediaId: 'uploaded-media',
        },
      });
    });
    api.handlers.set(flow === 'post' ? 'POST /posts' : 'PATCH /users/me', route => {
      writes++;
      return route.fulfill({ json: flow === 'post' ? api.post : api.user });
    });
    await page.goto(flow === 'post' ? '/' : '/profile/edit');
    if (flow === 'post') {
      await page
        .getByRole('textbox', { name: 'Post content', exact: true })
        .fill('Pending upload draft');
      await page.locator('input[type=file]').setInputFiles(upload);
      await expect(
        page.getByRole('img', { name: 'Post upload preview', exact: true })
      ).toBeVisible();
      await page.getByRole('button', { name: 'Post', exact: true }).click();
    } else {
      await page.getByLabel('Choose avatar image', { exact: true }).setInputFiles(upload);
      await expect(page.getByText('draft.png', { exact: false })).toBeVisible();
      await page.getByRole('button', { name: 'Save profile', exact: true }).click();
    }
    await expect.poll(() => uploadStarted).toBe(true);
    await page.getByRole('button', { name: 'Log out', exact: true }).click();
    await expect(
      page.getByRole('heading', { name: 'Sign in to your circle', exact: true })
    ).toBeVisible();
    const response = page.waitForResponse(result => result.url().endsWith('/media/upload'));
    pending.resolve();
    await response;
    await page.evaluate(
      () =>
        new Promise<void>(resolve =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
        )
    );
    expect(writes).toBe(0);
  });
}

test('a profile response after logout cannot restore the old account', async ({ page, api }) => {
  const pending = deferred();
  let started = false;
  api.handlers.set('PATCH /users/me', async route => {
    started = true;
    await pending.promise;
    return route.fulfill({ json: { ...api.user, name: 'Late old account response' } });
  });
  await page.goto('/profile/edit');
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Pending name');
  await page.getByRole('button', { name: 'Save profile', exact: true }).click();
  await expect.poll(() => started).toBe(true);
  await page.getByRole('button', { name: 'Log out', exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  const response = page.waitForResponse(
    result => result.request().method() === 'PATCH' && result.url().endsWith('/users/me')
  );
  pending.resolve();
  await response;
  await page.evaluate(
    () =>
      new Promise<void>(resolve =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      )
  );
  await expect(page.getByRole('heading', { name: 'Sign in to your circle' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('circlo_auth_token'))).toBeNull();
});

test('backend users without location render and profile writes only supported fields', async ({
  page,
  api,
}) => {
  api.handlers.set('GET /auth/me', route => {
    const { location: _location, isFollowing: _following, ...user } = api.user;
    return route.fulfill({ json: { ...user, role: 'USER' } });
  });
  let payload: Record<string, unknown> | undefined;
  api.handlers.set('PATCH /users/me', route => {
    payload = route.request().postDataJSON();
    api.user = { ...api.user, ...payload };
    return route.fulfill({ json: api.user });
  });
  await page.goto('/profile/edit');
  await expect(page.getByRole('textbox', { name: 'Username', exact: true })).toHaveAttribute(
    'readonly',
    ''
  );
  await expect(page.getByLabel('Location', { exact: true })).toHaveCount(0);
  await page.getByLabel('Name', { exact: true }).fill('Noah Connected');
  await page.getByRole('textbox', { name: 'Bio', exact: true }).fill('Connected bio');
  await page.getByRole('button', { name: 'Save profile', exact: true }).click();
  await expect(page).toHaveURL(/\/profile\/u2$/);
  expect(payload).toEqual({ name: 'Noah Connected', bio: 'Connected bio' });
});

test('comment likes toggle an unknown server state and survive a feed refetch', async ({
  page,
  api,
}) => {
  const parent = api.post.comments[0];
  parent.likesCount = 2;
  delete parent.isLiked;
  const inputs: unknown[] = [];
  let liked = true; // The server already knows this account liked the comment.
  api.handlers.set('POST /comments/c1/like', route => {
    const input = route.request().postDataJSON();
    inputs.push(input);
    liked = typeof input.isLiked === 'boolean' ? input.isLiked : !liked;
    parent.likesCount = liked ? 2 : 1;
    return route.fulfill({
      json: { id: parent.id, isLiked: liked, likesCount: parent.likesCount },
    });
  });
  await page.goto('/');
  const post = page.locator('#post-p1');
  await post.getByRole('button', { name: 'Comment', exact: true }).click();
  const toggle = post.getByRole('button', { name: 'Toggle comment like' }).first();
  await expect(toggle).toHaveAttribute('aria-pressed', 'mixed');
  await toggle.click();
  await expect(
    post.getByRole('button', { name: 'Like comment', exact: true }).first()
  ).toHaveAttribute('aria-pressed', 'false');
  expect(inputs).toEqual([{}]);
  await post.getByRole('button', { name: 'Like comment', exact: true }).first().click();
  await expect(
    post.getByRole('button', { name: 'Unlike comment', exact: true }).first()
  ).toHaveAttribute('aria-pressed', 'true');
  expect(inputs).toEqual([{}, { isLiked: true }]);
  await page.getByRole('button', { name: 'Refresh feed', exact: true }).click();
  await expect(
    post.getByRole('button', { name: 'Unlike comment', exact: true }).first()
  ).toHaveAttribute('aria-pressed', 'true');
});

test('a successful comment edit keeps its marker when backend reads omit editedAt', async ({
  page,
  api,
}) => {
  const parent = api.post.comments[0];
  parent.author = api.user;
  api.handlers.set('PATCH /comments/c1', route => {
    parent.content = route.request().postDataJSON().content;
    return route.fulfill({ json: { ...parent, replies: [] } });
  });
  await page.goto('/');
  const post = page.locator('#post-p1');
  await post.getByRole('button', { name: 'Comment', exact: true }).click();
  await post.getByRole('button', { name: 'Edit comment', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit comment', exact: true });
  await dialog.getByRole('textbox').fill('Saved by the backend');
  await dialog.getByRole('button', { name: 'Save comment', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(post.getByText('Saved by the backend', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Refresh feed', exact: true }).click();
  await expect(post.getByText('Edited', { exact: true })).toBeVisible();
  await expect(post.getByText('Existing nested reply', { exact: true })).toBeVisible();
});

test('report response with a MongoDB _id confirms only after the server succeeds', async ({
  page,
  api,
}) => {
  api.post.author = api.person;
  let report: Record<string, unknown> | undefined;
  api.handlers.set('POST /reports', route => {
    report = route.request().postDataJSON();
    return route.fulfill({
      status: 201,
      json: { _id: 'report-from-mongo', ...report, status: 'PENDING' },
    });
  });
  await page.goto('/');
  await page.locator('#post-p1').getByRole('button', { name: 'Post actions' }).click();
  await page.getByRole('button', { name: 'Report post', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Report post' });
  await dialog
    .getByLabel('Reason', { exact: true })
    .selectOption({ label: 'Spam or misleading content' });
  await dialog.getByRole('button', { name: 'Submit report' }).click();
  await expect(dialog.getByRole('status')).toContainText('Your report has been submitted.');
  expect(report).toEqual({ type: 'POST', targetId: 'p1', reason: 'Spam or misleading content' });
});

test('share and bookmarks remain local previews while the app uses API data', async ({
  page,
  api,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const post = page.locator('#post-p1');
  await post.getByRole('button', { name: 'Save post', exact: true }).click();
  await expect(post.getByRole('button', { name: 'Unsave post', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true'
  );
  await post.getByRole('button', { name: 'Share post', exact: true }).click();
  let dialog = page.getByRole('dialog', { name: 'Share post', exact: true });
  await dialog.getByLabel('Add your thoughts', { exact: false }).fill('My share caption');
  await dialog.getByRole('button', { name: 'Preview share', exact: true }).click();
  dialog = page.getByRole('dialog', { name: 'Share preview', exact: true });
  await expect(dialog.getByText('My share caption', { exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await page.getByRole('button', { name: 'Open menu', exact: true }).click();
  await page.getByRole('link', { name: 'Saved posts', exact: true }).click();
  await expect(page).toHaveURL(/\/saved$/);
  await expect(page.getByText(api.post.content, { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true
  );
  await page.getByRole('button', { name: `Remove saved post by ${api.user.name}` }).click();
  await expect(page.getByText('Your favorites belong here', { exact: true })).toBeVisible();
});

test('API account recovery acknowledges the request without claiming email delivery', async ({
  page,
  api,
}) => {
  api.handlers.set('POST /auth/forgot-password', route =>
    route.fulfill({ json: { success: true, message: 'Email was sent' } })
  );
  await page.goto('/forgot-password');
  await page.getByRole('textbox', { name: 'Email address', exact: true }).fill('noah@example.com');
  await page.getByRole('button', { name: 'Send reset link', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Request received', exact: true })).toBeVisible();
  await expect(page.locator('body')).not.toContainText('We sent password reset instructions');
});
