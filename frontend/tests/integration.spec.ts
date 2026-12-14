import { expect, test, type Page } from '@playwright/test';

async function login(page: Page, email = 'noah@example.com', password = 'user123') {
  await page.goto('/login');
  await page.locator('input[type=email]').fill(email);
  await page.locator('input[type=password]').fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}

const errors = new Map<Page, string[]>();
test.beforeEach(({ page }) => {
  const messages: string[] = [];
  errors.set(page, messages);
  page.on('pageerror', error => messages.push(error.message));
});
test.afterEach(({ page }) => {
  expect(errors.get(page), 'Uncaught browser errors').toEqual([]);
  errors.delete(page);
});

test('user routes preserve identity across reload and deny admin access', async ({ page }) => {
  await page.goto('/messages');
  await expect(page).toHaveURL(/\/login$/);
  await login(page);
  await expect(page).toHaveURL(/\/messages$/);
  await expect(page.getByRole('heading', { name: 'Messages', exact: true })).toBeVisible();
  await page.reload();
  await expect(page.locator('header').getByRole('button', { name: 'Noah Williams' })).toBeVisible();
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('.shell')).toHaveCount(0);
  for (const [path, heading] of [
    ['/search', 'Discover people'],
    ['/profile/u2', 'Noah Williams'],
    ['/profile/u2/followers', 'Noah Williams’s followers'],
    ['/profile/u2/following', 'Noah Williams’s following'],
    ['/notifications', 'Notifications'],
    ['/messages', 'Messages'],
    ['/settings', 'Settings'],
  ]) {
    await page.goto(path);
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
  }
});

test('post composer, likes, comments, edit and delete still work', async ({ page }) => {
  await login(page);
  const content = 'Integration post from the preserved user UI';
  await page.getByPlaceholder("What's happening, Noah?").fill(content);
  await page.getByRole('button', { name: 'Post', exact: true }).click();
  const post = page.locator('section').filter({ has: page.getByText(content, { exact: true }) });
  await expect(post).toBeVisible();
  await post.getByRole('button', { name: 'Like', exact: true }).click();
  await expect(post.getByText('1 likes', { exact: true })).toBeVisible();
  await post.getByRole('button', { name: 'Comment', exact: true }).click();
  await post.getByPlaceholder('Write a comment…').fill('Comment on the integrated app');
  await post.getByRole('button', { name: 'Send comment', exact: true }).click();
  await expect(post.getByText('Comment on the integrated app', { exact: true })).toBeVisible();
  await post.getByRole('button', { name: 'Post actions' }).click();
  await post.getByRole('button', { name: 'Edit post', exact: true }).click();
  const edit = page.getByRole('dialog', { name: 'Edit post', exact: true });
  await edit.locator('textarea').fill(`${content} updated`);
  await edit.getByRole('button', { name: 'Save changes' }).click();
  const updated = page
    .locator('section')
    .filter({ has: page.getByText(`${content} updated`, { exact: true }) });
  await expect(updated).toBeVisible();
  await updated.getByRole('button', { name: 'Post actions' }).click();
  await updated.getByRole('button', { name: 'Delete', exact: true }).click();
  await page
    .getByRole('dialog', { name: 'Delete this post?' })
    .getByRole('button', { name: 'Delete post' })
    .click();
  await expect(page.getByText(`${content} updated`, { exact: true })).toHaveCount(0);
});

test('notifications, search/follow and messaging use the preserved services', async ({ page }) => {
  await login(page);
  await page.getByRole('button', { name: /Notifications, \d+ unread/ }).click();
  const popup = page.getByRole('region', { name: 'Recent notifications' });
  await expect(popup).toBeVisible();
  await popup.getByRole('button', { name: 'Mark all read' }).click();
  await expect(popup.getByText('You’re all caught up')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(popup).toHaveCount(0);
  await page.goto('/search');
  await page.getByPlaceholder('Search by name or username').fill('Sofia');
  const person = page
    .locator('section')
    .filter({ has: page.getByRole('heading', { name: 'Sofia Martinez' }) });
  await person.getByRole('button', { name: 'Following', exact: true }).click();
  await expect(person.getByRole('button', { name: 'Follow', exact: true })).toBeVisible();
  await page.goto('/messages');
  await page.getByPlaceholder('Write a message…').fill('Message after integration');
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByText('Message after integration', { exact: true }).last()).toBeVisible();
});

test('registration and edited profile survive reload without gaining admin role', async ({
  page,
}) => {
  await page.goto('/register');
  await page.getByLabel('Full name').fill('Loi Integration');
  await page.getByLabel('Username').fill('loi.integration');
  await page.getByLabel('Email', { exact: true }).fill('loi.integration@example.com');
  await page.getByLabel('Password', { exact: true }).fill('user123');
  await page.getByRole('button', { name: 'Create account', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Your feed' })).toBeVisible();
  await page.goto('/profile/edit');
  await page.getByLabel('Name', { exact: true }).fill('Loi Updated');
  await page.getByRole('button', { name: 'Save profile' }).click();
  await expect(page.getByRole('heading', { name: 'Loi Updated', exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Loi Updated', exact: true })).toBeVisible();
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/$/);
  await page.getByRole('button', { name: 'Log out', exact: true }).click();
  await login(page, 'user@circlo.vn');
  await expect(page.locator('header').getByRole('button', { name: 'Maya Chen' })).toBeVisible();
});

test('Hang admin menu, existing data and shared logout stay intact', async ({ page }) => {
  await login(page, 'admin@circlo.vn', 'wrong-password');
  await expect(page.getByRole('alert')).toContainText('incorrect');
  await page.locator('input[type=password]').fill('admin123');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.locator('.dashboard-toolbar')).toBeVisible();
  await expect(page.getByText('Tăng trưởng cộng đồng', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.locator('.dashboard-toolbar')).toBeVisible();
  const menu = page.locator('.shell > aside nav button');
  await expect(menu).toHaveCount(10);
  const labels = [
    'Tổng quan',
    'Người dùng',
    'Bài viết',
    'Bình luận',
    'Báo cáo',
    'Tin nhắn',
    'Thông báo',
    'Vai trò & quyền',
    'Nhật ký hoạt động',
    'Cài đặt',
  ];
  for (let index = 0; index < labels.length; index++) {
    await menu.nth(index).click();
    await expect(page.locator('.shell > main > header h3')).toHaveText(labels[index]);
  }
  await page.getByRole('button', { name: 'Đăng xuất', exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  expect(await page.evaluate(() => localStorage.getItem('circlo_auth_token'))).toBeNull();
  expect(await page.evaluate(() => localStorage.getItem('circlo_session'))).toBeNull();
  // Both CSS systems have been loaded: user styling must still survive.
  await login(page);
  await expect(page.getByRole('heading', { name: 'Your feed' })).toBeVisible();
  expect(await page.locator('.user-app').evaluate(el => getComputedStyle(el).fontFamily)).toContain(
    'Manrope'
  );
});

test('Hang legacy sessions migrate and expired sessions return to login', async ({ page }) => {
  await page.goto('/login');
  await page.evaluate(() =>
    localStorage.setItem(
      'circlo_session',
      JSON.stringify({ id: 'ADM-001', name: 'Maya Chen', role: 'Admin' })
    )
  );
  await page.goto('/admin');
  await expect(page.locator('.dashboard-toolbar')).toBeVisible();
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem(
      'circlo_session',
      JSON.stringify({ id: 'USR-1001', name: 'Nguyễn Minh Anh', role: 'User' })
    );
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Your feed' })).toBeVisible();
  await page.evaluate(() => localStorage.setItem('circlo_auth_token', 'expired-token'));
  await page.reload();
  await expect(page).toHaveURL(/\/login$/);
  expect(await page.evaluate(() => localStorage.getItem('circlo_auth_token'))).toBeNull();
});

test('mobile routes retain the user layout without horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page);
  await expect(page.getByRole('heading', { name: 'Your feed' })).toBeVisible();
  for (const [path, heading] of [
    ['/', 'Your feed'],
    ['/search', 'Discover people'],
    ['/profile/u2', 'Noah Williams'],
    ['/profile/edit', 'Edit profile'],
    ['/messages', 'Messages'],
    ['/notifications', 'Notifications'],
    ['/settings', 'Settings'],
  ]) {
    await page.goto(path);
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      path
    ).toBeTruthy();
  }
  await page.goto('/');
  await page.getByRole('button', { name: 'Open menu', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Log out', exact: true })).toBeVisible();
});
