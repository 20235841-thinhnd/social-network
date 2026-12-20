import { expect, test } from './fixtures';

for (const [resource, menu] of [
  ['posts', 'Bài viết'],
  ['comments', 'Bình luận'],
]) {
  test(`Admin can isolate AI warnings in ${resource} independently of moderation status`, async ({
    page,
    api,
  }) => {
    api.user.role = 'ADMIN';
    api.handlers.set('GET /admin/stats', route => route.fulfill({ json: { growth: [] } }));
    for (const key of ['GET /admin/logs', 'GET /admin/reports']) {
      api.handlers.set(key, route => route.fulfill({ json: [] }));
    }
    const flagged = { ...api.post, status: 'PUBLISHED', aiFlagged: true, content: 'Câu cần xem' };
    const ordinary = { ...api.post, id: 'p2', status: 'PUBLISHED', content: 'Bài cũ' };
    api.handlers.set(`GET /admin/${resource}`, async route => {
      const params = new URL(route.request().url()).searchParams;
      const items = params.get('aiFlagged') === 'true' ? [flagged] : [flagged, ordinary];
      await route.fulfill({ json: { items, total: items.length, page: 1, pages: 1 } });
    });

    await page.goto('/admin');
    await page.locator('aside nav').getByRole('button', { name: menu, exact: true }).click();
    const rows = page.locator('.adm-table tbody tr');
    await expect(rows).toHaveCount(2);
    await expect(rows.getByText('Cảnh báo AI', { exact: true })).toHaveCount(1);
    const toggle = page.getByRole('button', { name: 'Chỉ hiện cảnh báo AI' });
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await expect(rows).toHaveCount(1);
    await expect(rows).toContainText('Hiển thị');
    await rows.click();
    await expect(page.locator('.modal')).toContainText('xúc phạm hoặc đe dọa');
    await page.getByRole('button', { name: 'Đóng', exact: true }).click();
    await toggle.click();
    await expect(rows).toHaveCount(2);
  });
}
