import type { Page } from '@playwright/test';
import type { UpdateProfileInput } from '../../src/user/types';
import { expect, test, uploadUrl } from './fixtures';

async function pngUpload(page: Page, name: string, color: string) {
  // Browser-generated pixels provide a PNG that the current browser can decode.
  const data = await page.evaluate(fill => {
    const canvas = document.createElement('canvas');
    canvas.width = 2;
    canvas.height = 2;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('A canvas context is required to prepare an image fixture.');
    context.fillStyle = fill;
    context.fillRect(0, 0, 2, 2);
    return canvas.toDataURL('image/png').split(',')[1];
  }, color);
  return { name, mimeType: 'image/png', buffer: Buffer.from(data, 'base64') };
}

const dataUrl = (file: { buffer: Buffer }) =>
  `data:image/png;base64,${file.buffer.toString('base64')}`;

test('composer replaces, removes, and reselects the same image before sending its bytes', async ({
  page,
  api,
}) => {
  const payloads: { content: string; mediaId?: string }[] = [];
  const uploads: Buffer[] = [];
  api.handlers.set('POST /media/upload', async route => {
    const request = route.request();
    const body = new Response(new Uint8Array(request.postDataBuffer()!), {
      headers: { 'content-type': request.headers()['content-type'] },
    });
    const form = await body.formData();
    expect(form.get('purpose')).toBe('POST');
    const file = form.get('file') as File;
    expect(file.name).toBe('replacement.png');
    expect(file.type).toBe('image/png');
    uploads.push(Buffer.from(await file.arrayBuffer()));
    await route.fulfill({
      status: 201,
      json: {
        mediaId: 'uploaded-replacement',
        secure_url: uploadUrl('POST'),
        resourceType: 'image',
      },
    });
  });
  api.handlers.set('POST /posts', async route => {
    const input = route.request().postDataJSON() as (typeof payloads)[number];
    payloads.push(input);
    const created = { ...api.post, ...input, id: 'image-created', comments: [], commentsCount: 0 };
    api.posts = [created, ...api.posts];
    await route.fulfill({ json: created });
  });
  await page.goto('/');
  const original = await pngUpload(page, 'original.png', '#ef4444');
  const replacement = await pngUpload(page, 'replacement.png', '#2563eb');
  const draft = page.getByPlaceholder("What's happening, Noah?");
  const composer = page.locator('section').filter({ has: draft });
  const input = composer.locator('input[type=file]');
  const preview = composer.getByRole('img', { name: 'Post upload preview', exact: true });
  await draft.fill('Keep my words while I choose an image');
  await input.setInputFiles(original);
  await expect(preview).toHaveJSProperty('naturalWidth', 2);
  const originalUrl = await preview.getAttribute('src');
  await expect(composer.getByText(original.name, { exact: true })).toBeVisible();
  await expect(input).toHaveValue('');

  await input.setInputFiles(replacement);
  await expect(preview).not.toHaveAttribute('src', originalUrl!);
  await expect(preview).toHaveJSProperty('naturalWidth', 2);
  await expect(composer.getByText(replacement.name, { exact: true })).toBeVisible();
  const replacementUrl = await preview.getAttribute('src');
  await composer.getByRole('button', { name: 'Remove image', exact: true }).click();
  await expect(preview).toHaveCount(0);
  await expect(composer.getByText(replacement.name, { exact: true })).toHaveCount(0);
  await input.setInputFiles(replacement);
  await expect(preview).toHaveAttribute('src', replacementUrl!);
  await expect(preview).toHaveJSProperty('naturalWidth', 2);
  await expect(input).toHaveValue('');
  await expect(draft).toHaveValue('Keep my words while I choose an image');

  await composer.getByRole('button', { name: 'Post', exact: true }).click();
  await expect.poll(() => payloads.length).toBe(1);
  expect(payloads[0]).toEqual({
    content: 'Keep my words while I choose an image',
    mediaId: 'uploaded-replacement',
  });
  expect(uploads).toEqual([replacement.buffer]);
  await expect(draft).toHaveValue('');
  await expect(preview).toHaveCount(0);
});

test('unsupported, empty, oversized, and corrupt replacements preserve a good composer image', async ({
  page,
  api,
}) => {
  await page.goto('/');
  const good = await pngUpload(page, 'good.png', '#16a34a');
  const draft = page.getByPlaceholder("What's happening, Noah?");
  const composer = page.locator('section').filter({ has: draft });
  const input = composer.locator('input[type=file]');
  const preview = composer.getByRole('img', { name: 'Post upload preview', exact: true });
  await draft.fill('This draft survives every rejected replacement');
  await input.setInputFiles(good);
  await expect(preview).toHaveJSProperty('naturalWidth', 2);
  const goodUrl = await preview.getAttribute('src');

  const rejected = [
    {
      file: { name: 'document.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.7') },
      error: /supported image/i,
    },
    {
      file: { name: 'empty.png', mimeType: 'image/png', buffer: Buffer.alloc(0) },
      error: /file is empty/i,
    },
    {
      file: {
        name: 'too-large.png',
        mimeType: 'image/png',
        buffer: Buffer.alloc(5 * 1024 * 1024 + 1),
      },
      error: /image is too large/i,
    },
    {
      file: { name: 'corrupt.png', mimeType: 'image/png', buffer: Buffer.from('not PNG pixels') },
      error: /image cannot be opened/i,
    },
  ];
  for (const attempt of rejected) {
    await input.setInputFiles(attempt.file);
    await expect(composer.getByRole('alert')).toContainText(attempt.error);
    await expect(preview).toHaveAttribute('src', goodUrl!);
    await expect(preview).toHaveJSProperty('naturalWidth', 2);
    await expect(composer.getByText(good.name, { exact: true })).toBeVisible();
    await expect(draft).toHaveValue('This draft survives every rejected replacement');
    await expect(input).toBeEnabled();
    await expect(composer.getByRole('button', { name: 'Post', exact: true })).toBeEnabled();
  }
  await input.setInputFiles(good);
  await expect(composer.getByRole('alert')).toHaveCount(0);
  await expect(preview).toHaveAttribute('src', goodUrl!);
  expect(api.unexpectedRequests).toEqual([]);
});

test('profile avatar and cover can change, remove, and reselect independently without losing text', async ({
  page,
  api,
}) => {
  await page.goto('/profile/edit');
  const coverFile = await pngUpload(page, 'cover.png', '#7c3aed');
  const nextCover = await pngUpload(page, 'next-cover.png', '#d97706');
  const avatarFile = await pngUpload(page, 'avatar.png', '#0891b2');
  const form = page.locator('form');
  const avatar = form.getByRole('img', { name: "Noah Williams's avatar", exact: true });
  const cover = page.getByRole('img', { name: 'Cover preview', exact: true });
  const avatarInput = page.getByLabel('Choose avatar image', { exact: true });
  const coverInput = page.getByLabel('Choose cover image', { exact: true });
  await form.getByRole('textbox', { name: 'Bio', exact: true }).fill('Keep this profile draft');
  await coverInput.setInputFiles(coverFile);
  await expect(cover).toHaveJSProperty('naturalWidth', 2);
  await avatarInput.setInputFiles(avatarFile);
  await expect(avatar).toHaveJSProperty('naturalWidth', 2);
  const avatarUrl = await avatar.getAttribute('src');

  await coverInput.setInputFiles(nextCover);
  await expect(page.getByText(/next-cover\.png/)).toBeVisible();
  await expect(cover).toHaveJSProperty('naturalWidth', 2);
  const coverUrl = await cover.getAttribute('src');
  await expect(avatar).toHaveAttribute('src', avatarUrl!);
  await page.getByRole('button', { name: 'Remove avatar', exact: true }).click();
  await expect(avatar).not.toHaveAttribute('src', /.+/);
  await expect(avatar).toHaveText('NW');
  await expect(cover).toHaveAttribute('src', coverUrl!);
  await avatarInput.setInputFiles(avatarFile);
  await expect(avatar).toHaveAttribute('src', avatarUrl!);
  await expect(avatarInput).toHaveValue('');

  await page.getByRole('button', { name: 'Remove cover', exact: true }).click();
  await expect(cover).toHaveCount(0);
  await expect(avatar).toHaveAttribute('src', avatarUrl!);
  await coverInput.setInputFiles(nextCover);
  await expect(cover).toHaveAttribute('src', coverUrl!);
  await expect(coverInput).toHaveValue('');
  await expect(form.getByRole('textbox', { name: 'Bio', exact: true })).toHaveValue(
    'Keep this profile draft'
  );
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(api.unexpectedRequests).toEqual([]);
});

test('profile rejects replacements per image and preserves both existing images until a valid choice', async ({
  page,
  api,
}) => {
  const savedAvatar = await pngUpload(page, 'saved-avatar.png', '#dc2626');
  const savedCover = await pngUpload(page, 'saved-cover.png', '#059669');
  api.user.avatar = dataUrl(savedAvatar);
  api.user.cover = dataUrl(savedCover);
  await page.goto('/profile/edit');
  const form = page.locator('form');
  const avatar = form.getByRole('img', { name: "Noah Williams's avatar", exact: true });
  const cover = page.getByRole('img', { name: 'Cover preview', exact: true });
  const avatarInput = page.getByLabel('Choose avatar image', { exact: true });
  const coverInput = page.getByLabel('Choose cover image', { exact: true });
  await expect(avatar).toHaveAttribute('src', dataUrl(savedAvatar));
  await expect(cover).toHaveAttribute('src', dataUrl(savedCover));

  await coverInput.setInputFiles({
    name: 'not-an-image.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.7'),
  });
  await expect(page.getByRole('alert')).toContainText(/supported image/i);
  await avatarInput.setInputFiles({
    name: 'broken-avatar.png',
    mimeType: 'image/png',
    buffer: Buffer.from('broken PNG'),
  });
  await expect(page.getByRole('alert')).toHaveCount(2);
  await expect(page.getByRole('alert').filter({ hasText: /cannot be opened/i })).toBeVisible();
  await expect(avatar).toHaveAttribute('src', dataUrl(savedAvatar));
  await expect(cover).toHaveAttribute('src', dataUrl(savedCover));

  const validCover = await pngUpload(page, 'valid-cover.png', '#2563eb');
  await coverInput.setInputFiles(validCover);
  await expect(cover).toHaveAttribute('src', dataUrl(validCover));
  await expect(page.getByRole('alert')).toHaveCount(1);
  await expect(page.getByRole('alert')).toContainText(/cannot be opened/i);
  await expect(avatar).toHaveAttribute('src', dataUrl(savedAvatar));
  const validAvatar = await pngUpload(page, 'valid-avatar.png', '#db2777');
  await avatarInput.setInputFiles(validAvatar);
  await expect(avatar).toHaveAttribute('src', dataUrl(validAvatar));
  await expect(page.getByRole('alert')).toHaveCount(0);
});

for (const removedField of ['avatar', 'cover'] as const) {
  const changedField = removedField === 'avatar' ? 'cover' : 'avatar';
  test(`profile clears saved ${removedField} explicitly and serializes the selected ${changedField}`, async ({
    page,
    api,
  }) => {
    const savedAvatar = await pngUpload(page, 'saved-avatar.png', '#7c3aed');
    const savedCover = await pngUpload(page, 'saved-cover.png', '#0d9488');
    const selected = await pngUpload(page, 'selected.png', '#f97316');
    api.user.avatar = dataUrl(savedAvatar);
    api.user.cover = dataUrl(savedCover);
    const payloads: UpdateProfileInput[] = [];
    api.handlers.set('PATCH /users/me', async route => {
      const input = route.request().postDataJSON() as UpdateProfileInput;
      payloads.push(input);
      api.user = { ...api.user, ...input };
      await route.fulfill({ json: api.user });
    });
    await page.goto('/profile/edit');
    await page.getByLabel(`Choose ${changedField} image`, { exact: true }).setInputFiles(selected);
    const changedPreview =
      changedField === 'cover'
        ? page.getByRole('img', { name: 'Cover preview', exact: true })
        : page.locator('form').getByRole('img', { name: "Noah Williams's avatar", exact: true });
    await expect(changedPreview).toHaveAttribute('src', dataUrl(selected));
    await page.getByRole('button', { name: `Remove ${removedField}`, exact: true }).click();
    await expect(
      page.getByText(
        `${removedField === 'avatar' ? 'Avatar' : 'Cover'} will be removed when you save.`,
        { exact: true }
      )
    ).toBeVisible();
    await page.getByRole('button', { name: 'Save profile', exact: true }).click();
    await expect.poll(() => payloads.length).toBe(1);
    expect(payloads[0][removedField]).toBe('');
    expect(payloads[0][changedField]).toBe(uploadUrl(changedField));
    expect(
      Object.values(payloads[0]).some(
        value => typeof value === 'string' && value.startsWith('blob:')
      )
    ).toBe(false);
    expect(payloads[0]).toMatchObject({
      name: api.user.name,
      bio: 'Original bio',
    });
    expect(payloads[0]).not.toHaveProperty('username');
    expect(payloads[0]).not.toHaveProperty('location');
    await expect(page).toHaveURL(/\/profile\/u2$/);
  });
}
