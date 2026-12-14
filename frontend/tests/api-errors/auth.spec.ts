import { deferred, expect, test } from './fixtures';

test('logout keeps the previous token when another account signs in immediately', async ({
  page,
  api,
}) => {
  let authorization = '';
  api.handlers.set('POST /auth/logout', route => {
    authorization = route.request().headers().authorization ?? '';
    return route.fulfill({ json: { success: true } });
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Your feed' })).toBeVisible();
  await page.evaluate(async () => {
    const loadClient = new Function('return import("/src/user/services/api/apiClient.ts")');
    const { apiClient } = await loadClient();
    const logout = apiClient.post('/auth/logout', undefined, {
      headers: { Authorization: 'Bearer old-account-token' },
    });
    localStorage.setItem('circlo_auth_token', 'new-account-token');
    await logout;
  });
  expect(authorization).toBe('Bearer old-account-token');
  expect(await page.evaluate(() => localStorage.getItem('circlo_auth_token'))).toBe(
    'new-account-token'
  );
});

test('sign in failure keeps credentials and a retry restores the user session', async ({
  page,
  api,
}) => {
  const pending = deferred();
  const inputs: unknown[] = [];
  api.handlers.set('POST /auth/login', async route => {
    inputs.push(route.request().postDataJSON());
    if (inputs.length === 1) {
      await pending.promise;
      return route.fulfill({ status: 401, json: { message: 'Email or password is incorrect.' } });
    }
    return route.fulfill({ json: { user: api.user, token: 'api-retried-token' } });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Log out', exact: true }).click();
  const email = page.getByRole('textbox', { name: 'Email address' });
  const password = page.getByLabel('Password', { exact: true });
  await email.fill(api.user.email);
  await password.fill('wrong-then-retried');
  const submit = page.getByRole('button', { name: 'Sign in', exact: true });
  await submit.click();
  await expect.poll(() => inputs.length).toBe(1);
  await expect(submit).toBeDisabled();
  pending.resolve();
  await expect(page.getByRole('alert')).toContainText('Email or password is incorrect.');
  await expect(email).toHaveValue(api.user.email);
  await expect(password).toHaveValue('wrong-then-retried');
  await submit.click();
  await expect(page.getByRole('heading', { name: 'Your feed' })).toBeVisible();
  expect(inputs).toEqual([
    { email: api.user.email, password: 'wrong-then-retried' },
    { email: api.user.email, password: 'wrong-then-retried' },
  ]);
  expect(await page.evaluate(() => localStorage.getItem('circlo_auth_token'))).toBe(
    'api-retried-token'
  );
});

test('registration rejects a short password locally and preserves fields after API failure', async ({
  page,
  api,
}) => {
  const inputs: unknown[] = [];
  api.handlers.set('POST /auth/register', async route => {
    inputs.push(route.request().postDataJSON());
    return route.fulfill({ status: 409, json: { message: 'This email already has an account.' } });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Log out', exact: true }).click();
  await page.getByRole('link', { name: 'Create an account' }).click();
  await page.getByLabel('Full name').fill('Loi Test');
  await page.getByLabel('Username').fill('loi test');
  await page.getByLabel('Email', { exact: true }).fill('loi@example.com');
  await page.getByLabel('Password', { exact: true }).pressSequentially('123');
  await page.getByRole('button', { name: 'Create account', exact: true }).click();
  await expect(page.getByLabel('Password', { exact: true })).toBeFocused();
  expect(inputs).toEqual([]);
  await page.getByLabel('Password', { exact: true }).fill('secret123');
  await page.getByRole('button', { name: 'Create account', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('This email already has an account.');
  await expect(page.getByLabel('Full name')).toHaveValue('Loi Test');
  await expect(page.getByLabel('Username')).toHaveValue('loitest');
  await expect(page.getByLabel('Email', { exact: true })).toHaveValue('loi@example.com');
  await expect(page.getByLabel('Password', { exact: true })).toHaveValue('secret123');
  expect(inputs).toEqual([
    { name: 'Loi Test', username: 'loitest', email: 'loi@example.com', password: 'secret123' },
  ]);
});

test('password reset failure keeps the email and retries without an unhandled rejection', async ({
  page,
  api,
}) => {
  const pending = deferred();
  const inputs: unknown[] = [];
  api.handlers.set('POST /auth/forgot-password', async route => {
    inputs.push(route.request().postDataJSON());
    if (inputs.length === 1) {
      await pending.promise;
      return route.fulfill({ status: 500, json: { message: 'Internal mail transport trace' } });
    }
    return route.fulfill({ json: { message: 'Reset instructions prepared.' } });
  });
  await page.goto('/forgot-password');
  const email = page.getByRole('textbox', { name: 'Email address' });
  await email.fill('loi@example.com');
  const submit = page.getByRole('button', { name: 'Send reset link' });
  await submit.click();
  await expect.poll(() => inputs.length).toBe(1);
  await expect(submit).toBeDisabled();
  await expect(email).toBeDisabled();
  await page.locator('form').dispatchEvent('submit');
  expect(inputs).toHaveLength(1);
  pending.resolve();
  await expect(page.getByRole('alert')).toContainText(/reset|try again/i);
  await expect(page.getByRole('alert')).not.toContainText('Internal mail transport trace');
  await expect(email).toHaveValue('loi@example.com');
  await submit.click();
  await expect(page.getByRole('heading', { name: 'Request received' })).toBeVisible();
  await expect(
    page.getByText(
      'Your recovery request has been received. Password recovery is not available yet.'
    )
  ).toBeVisible();
  await expect(page.locator('body')).not.toContainText('We sent password reset instructions');
  expect(inputs).toEqual([{ email: 'loi@example.com' }, { email: 'loi@example.com' }]);
  await page.getByRole('button', { name: 'Use another email' }).click();
  await expect(email).toHaveValue('loi@example.com');
  await expect(page.getByRole('alert')).toHaveCount(0);
});
