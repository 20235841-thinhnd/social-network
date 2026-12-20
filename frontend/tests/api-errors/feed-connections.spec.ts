import type { Page } from '@playwright/test';
import type { Paginated, Post, User } from '../../src/user/types';
import { deferred, expect, test } from './fixtures';

function pageOf<T>(
  data: T[],
  page: number,
  limit: number,
  total: number,
  hasMore: boolean
): Paginated<T> {
  return { data, meta: { page, limit, total, hasMore } };
}

function postCopies(post: Post, count: number): Post[] {
  return Array.from({ length: count }, (_, index) => ({
    ...post,
    id: `feed-${index + 1}`,
    content: `Paginated feed card ${index + 1}`,
    comments: [],
    commentsCount: 0,
  }));
}

function memberCopies(user: User, count: number, prefix = 'Member'): User[] {
  return Array.from({ length: count }, (_, index) => ({
    ...user,
    id: `${prefix.toLowerCase()}-${index + 1}`,
    name: `${prefix} ${index + 1}`,
    username: `${prefix.toLowerCase()}.${index + 1}`,
    email: `${prefix.toLowerCase()}.${index + 1}@example.com`,
    followersCount: 0,
    followingCount: 0,
    isFollowing: false,
  }));
}

async function disableAutoLoading(page: Page) {
  // Exercise the supported manual fallback without real viewport intersections racing a click.
  await page.addInitScript(() => {
    Object.defineProperty(window, 'IntersectionObserver', { configurable: true, value: undefined });
  });
}

async function controlIntersections(page: Page) {
  await page.addInitScript(() => {
    const observers = new Set<ControlledObserver>();
    class ControlledObserver {
      private readonly targets = new Set<Element>();
      constructor(private readonly callback: IntersectionObserverCallback) {
        observers.add(this);
      }
      observe(target: Element) {
        this.targets.add(target);
        document.documentElement.dataset.feedObserverReady = 'true';
      }
      unobserve(target: Element) {
        this.targets.delete(target);
      }
      disconnect() {
        this.targets.clear();
        observers.delete(this);
      }
      takeRecords(): IntersectionObserverEntry[] {
        return [];
      }
      emit(visible: boolean) {
        const entries = [...this.targets].map(target => ({
          target,
          isIntersecting: visible,
          intersectionRatio: visible ? 1 : 0,
          time: performance.now(),
          rootBounds: null,
          boundingClientRect: target.getBoundingClientRect(),
          intersectionRect: target.getBoundingClientRect(),
        }));
        this.callback(entries, this as unknown as IntersectionObserver);
      }
    }
    Object.defineProperty(window, 'IntersectionObserver', {
      configurable: true,
      value: ControlledObserver,
    });
    window.addEventListener('feed-test:intersection', event => {
      for (const observer of observers) observer.emit((event as CustomEvent<boolean>).detail);
    });
  });
}

async function intersect(page: Page, visible: boolean) {
  await page.evaluate(value => {
    window.dispatchEvent(new CustomEvent('feed-test:intersection', { detail: value }));
  }, visible);
}

async function settleRendering(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>(resolve =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      )
  );
}

test('feed auto loading shares the pending request and rearms after a busy exit', async ({
  page,
  api,
}) => {
  await controlIntersections(page);
  const cards = postCopies(api.post, 9);
  const pending = deferred();
  const requestedPages: number[] = [];
  api.handlers.set('GET /posts/feed', async route => {
    const url = new URL(route.request().url());
    const pageNumber = Number(url.searchParams.get('page'));
    const limit = Number(url.searchParams.get('limit'));
    requestedPages.push(pageNumber);
    if (pageNumber === 2) await pending.promise;
    await route.fulfill({
      json: pageOf(
        cards.slice((pageNumber - 1) * limit, pageNumber * limit),
        pageNumber,
        limit,
        9,
        pageNumber < 3
      ),
    });
  });
  try {
    await page.goto('/');
    await expect(page.getByText(cards[0].content, { exact: true })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-feed-observer-ready', 'true');
    await intersect(page, true);
    await expect.poll(() => requestedPages).toEqual([1, 2]);
    const more = page.getByRole('button', { name: /^Loading more/ });
    await expect(more).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Refresh feed' })).toBeDisabled();
    await more.dispatchEvent('click');
    await intersect(page, true);
    await intersect(page, false);
    await intersect(page, true);
    await settleRendering(page);
    expect(requestedPages).toEqual([1, 2]);
    pending.resolve();
    await expect(page.getByText(cards[5].content, { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Load more posts', exact: true })).toBeEnabled();
    await intersect(page, true);
    await settleRendering(page);
    expect(requestedPages).toEqual([1, 2]);
    await intersect(page, false);
    await intersect(page, true);
    await expect(page.getByText(cards[8].content, { exact: true })).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: /all caught up/i })).toBeVisible();
    expect(requestedPages).toEqual([1, 2, 3]);
  } finally {
    pending.resolve();
  }
});

test('feed page two network retry retains the first page and composer draft', async ({
  page,
  api,
}) => {
  await disableAutoLoading(page);
  const cards = postCopies(api.post, 4);
  const requestedPages: number[] = [];
  let failing = true;
  api.handlers.set('GET /posts/feed', async route => {
    const url = new URL(route.request().url());
    const pageNumber = Number(url.searchParams.get('page'));
    const limit = Number(url.searchParams.get('limit'));
    requestedPages.push(pageNumber);
    if (pageNumber === 2 && failing) return route.abort('failed');
    return route.fulfill({
      json: pageOf(
        pageNumber === 1 ? cards.slice(0, 3) : cards.slice(3),
        pageNumber,
        limit,
        4,
        pageNumber === 1
      ),
    });
  });
  await page.goto('/');
  const draft = page.getByPlaceholder("What's happening, Noah?");
  await draft.fill('Keep this unsent draft during pagination failures');
  await page.getByRole('button', { name: 'Load more posts', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Unable to reach the server.');
  await expect(draft).toHaveValue('Keep this unsent draft during pagination failures');
  for (const card of cards.slice(0, 3)) {
    await expect(page.getByText(card.content, { exact: true })).toHaveCount(1);
  }
  failing = false;
  await page.getByRole('alert').getByRole('button', { name: 'Try again', exact: true }).click();
  await expect(page.getByText(cards[3].content, { exact: true })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(draft).toHaveValue('Keep this unsent draft during pagination failures');
  expect(requestedPages.filter(number => number === 1)).toHaveLength(1);
  expect(requestedPages.slice(1).every(number => number === 2)).toBe(true);
  await expect(page.getByRole('button', { name: 'Load more posts', exact: true })).toHaveCount(0);
});

test('a failed refresh preserves cards and draft while blocking page advancement until retry', async ({
  page,
  api,
}) => {
  await disableAutoLoading(page);
  const cards = postCopies(api.post, 6);
  const requestedPages: number[] = [];
  let failing = false;
  api.handlers.set('GET /posts/feed', async route => {
    const url = new URL(route.request().url());
    const pageNumber = Number(url.searchParams.get('page'));
    const limit = Number(url.searchParams.get('limit'));
    requestedPages.push(pageNumber);
    if (failing)
      return route.fulfill({ status: 500, json: { message: 'Private refresh stack trace' } });
    return route.fulfill({
      json: pageOf(
        cards.slice((pageNumber - 1) * limit, pageNumber * limit),
        pageNumber,
        limit,
        6,
        pageNumber === 1
      ),
    });
  });
  await page.goto('/');
  await expect(page.getByText(cards[0].content, { exact: true })).toBeVisible();
  const draft = page.getByPlaceholder("What's happening, Noah?");
  await draft.fill('Retain this draft across a failed refresh');
  failing = true;
  await page.getByRole('button', { name: 'Refresh feed' }).click();
  await expect(page.getByRole('alert')).toContainText('Could not refresh your feed.');
  await expect(page.getByRole('alert')).not.toContainText('Private refresh stack trace');
  const more = page.getByRole('button', { name: 'Load more posts', exact: true });
  await expect(more).toBeDisabled();
  await more.dispatchEvent('click');
  await settleRendering(page);
  expect(requestedPages.every(number => number === 1)).toBe(true);
  for (const card of cards.slice(0, 3)) {
    await expect(page.getByText(card.content, { exact: true })).toHaveCount(1);
  }
  failing = false;
  await page.getByRole('alert').getByRole('button', { name: 'Try again', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(more).toBeEnabled();
  await more.click();
  await expect(page.getByText(cards[5].content, { exact: true })).toBeVisible();
  await expect(draft).toHaveValue('Retain this draft across a failed refresh');
  expect(requestedPages.filter(number => number === 2)).toHaveLength(1);
});

test('a repeated feed page becomes a recoverable error instead of duplicate cards', async ({
  page,
  api,
}) => {
  await disableAutoLoading(page);
  const cards = postCopies(api.post, 4);
  const requestedPages: number[] = [];
  let repeated = true;
  api.handlers.set('GET /posts/feed', async route => {
    const url = new URL(route.request().url());
    const pageNumber = Number(url.searchParams.get('page'));
    const limit = Number(url.searchParams.get('limit'));
    requestedPages.push(pageNumber);
    return route.fulfill({
      json: pageOf(
        pageNumber === 1 || repeated ? cards.slice(0, 3) : cards.slice(3),
        pageNumber,
        limit,
        4,
        pageNumber === 1
      ),
    });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Load more posts', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Could not load more posts.');
  for (const card of cards.slice(0, 3)) {
    await expect(page.getByText(card.content, { exact: true })).toHaveCount(1);
  }
  repeated = false;
  await page.getByRole('button', { name: 'Refresh feed' }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.getByRole('button', { name: 'Load more posts', exact: true }).click();
  await expect(page.getByText(cards[3].content, { exact: true })).toBeVisible();
  for (const card of cards)
    await expect(page.getByText(card.content, { exact: true })).toHaveCount(1);
  expect(requestedPages.filter(number => number === 1)).toHaveLength(2);
});

test('connection totals, overlapping page deduplication and tabs stay consistent', async ({
  page,
  api,
}) => {
  const people = memberCopies(api.person, 22);
  const followed = memberCopies(api.person, 3, 'Followed');
  const requests: { type: string; page: number; limit: number }[] = [];
  for (const type of ['followers', 'following'] as const) {
    api.handlers.set(`GET /users/u2/${type}`, async route => {
      const url = new URL(route.request().url());
      const pageNumber = Number(url.searchParams.get('page'));
      const limit = Number(url.searchParams.get('limit'));
      requests.push({ type, page: pageNumber, limit });
      if (type === 'following') {
        return route.fulfill({ json: pageOf(followed, pageNumber, limit, 3, false) });
      }
      const data =
        pageNumber === 1
          ? people.slice(0, 20)
          : [{ ...people[19], name: 'Updated member 20' }, ...people.slice(20)];
      return route.fulfill({ json: pageOf(data, pageNumber, limit, 22, pageNumber === 1) });
    });
  }
  await page.goto('/profile/u2/followers');
  await expect(page.getByText('22 community members', { exact: true })).toBeVisible();
  await expect(page.getByText('Showing 20 of 22 followers', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Load more followers', exact: true }).click();
  await expect(page.getByText('Updated member 20', { exact: true })).toBeVisible();
  await expect(page.getByText('Member 20', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Member 22', { exact: true })).toHaveCount(1);
  const list = page.locator('main section');
  await expect(list.getByRole('button', { name: 'Follow', exact: true })).toHaveCount(22);
  const tabs = page.getByRole('navigation', { name: 'Connections', exact: true });
  await expect(tabs.getByRole('link', { name: 'Followers', exact: true })).toHaveAttribute(
    'aria-current',
    'page'
  );
  await tabs.getByRole('link', { name: 'Following', exact: true }).click();
  await expect(page).toHaveURL(/\/profile\/u2\/following$/);
  await expect(page.getByText('3 accounts followed', { exact: true })).toBeVisible();
  await expect(page.getByText('Followed 3', { exact: true })).toBeVisible();
  await expect(page.getByText('Member 1', { exact: true })).toHaveCount(0);
  await expect(tabs.getByRole('link', { name: 'Following', exact: true })).toHaveAttribute(
    'aria-current',
    'page'
  );
  expect(
    requests.filter(request => request.type === 'followers').map(request => request.page)
  ).toEqual([1, 2]);
  expect(requests.every(request => request.limit === 20)).toBe(true);
});

test('mobile profile popup fetches only when opened, previews six, and opens the full list', async ({
  page,
  api,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const people = memberCopies(api.person, 27);
  api.user.followersCount = 27;
  const requests: number[] = [];
  api.handlers.set('GET /users/u2/posts', route => route.fulfill({ json: [] }));
  api.handlers.set('GET /users/u2/followers', async route => {
    const url = new URL(route.request().url());
    const pageNumber = Number(url.searchParams.get('page'));
    const limit = Number(url.searchParams.get('limit'));
    requests.push(pageNumber);
    return route.fulfill({ json: pageOf(people.slice(0, 20), pageNumber, limit, 27, true) });
  });
  await page.goto('/profile/u2');
  await expect(page.getByRole('heading', { name: 'Noah Williams', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'No posts yet', exact: true })).toBeVisible();
  expect(requests).toEqual([]);
  await page.getByRole('button', { name: '27 followers', exact: true }).click();
  const popup = page.getByRole('dialog', { name: 'Followers', exact: true });
  await expect(popup.getByText('Showing 6 of 27 followers', { exact: true })).toBeVisible();
  await expect(popup.getByRole('link')).toHaveCount(7);
  await expect(popup.getByText('Member 7', { exact: true })).toHaveCount(0);
  const viewAll = popup.getByRole('link', { name: 'View all followers', exact: true });
  await expect(viewAll).toBeInViewport();
  expect(requests).toEqual([1]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const box = await popup.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.width).toBeLessThanOrEqual(390);
  await viewAll.click();
  await expect(page).toHaveURL(/\/profile\/u2\/followers$/);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByText('Showing 20 of 27 followers', { exact: true })).toBeVisible();
  await expect(page.getByText('Member 20', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('popup connection read failure retries without showing a false empty list', async ({
  page,
  api,
}) => {
  const people = memberCopies(api.person, 5);
  api.user.followersCount = 5;
  let failing = true;
  const requestedPages: number[] = [];
  api.handlers.set('GET /users/u2/posts', route => route.fulfill({ json: [] }));
  api.handlers.set('GET /users/u2/followers', async route => {
    const url = new URL(route.request().url());
    const pageNumber = Number(url.searchParams.get('page'));
    const limit = Number(url.searchParams.get('limit'));
    requestedPages.push(pageNumber);
    if (failing)
      return route.fulfill({ status: 500, json: { message: 'Private connection details' } });
    return route.fulfill({ json: pageOf(people, pageNumber, limit, 5, false) });
  });
  await page.goto('/profile/u2');
  await page.getByRole('button', { name: '5 followers', exact: true }).click();
  const popup = page.getByRole('dialog', { name: 'Followers', exact: true });
  await expect(popup.getByRole('alert')).toContainText('Could not load followers.');
  await expect(popup.getByRole('alert')).not.toContainText('Private connection details');
  await expect(popup.getByText('No followers yet.', { exact: true })).toHaveCount(0);
  failing = false;
  await popup.getByRole('button', { name: 'Try again', exact: true }).click();
  await expect(popup.getByText('Showing 5 of 5 followers', { exact: true })).toBeVisible();
  await expect(popup.getByRole('alert')).toHaveCount(0);
  await expect(popup.getByRole('link')).toHaveCount(6);
  expect(requestedPages.every(number => number === 1)).toBe(true);
});

test('connection page two retry preserves the first page and requests only the failed page', async ({
  page,
  api,
}) => {
  const people = memberCopies(api.person, 21);
  const requestedPages: number[] = [];
  let failing = true;
  api.handlers.set('GET /users/u2/followers', async route => {
    const url = new URL(route.request().url());
    const pageNumber = Number(url.searchParams.get('page'));
    const limit = Number(url.searchParams.get('limit'));
    requestedPages.push(pageNumber);
    if (pageNumber === 2 && failing) return route.abort('failed');
    return route.fulfill({
      json: pageOf(
        pageNumber === 1 ? people.slice(0, 20) : people.slice(20),
        pageNumber,
        limit,
        21,
        pageNumber === 1
      ),
    });
  });
  await page.goto('/profile/u2/followers');
  await expect(page.getByText('Showing 20 of 21 followers', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Load more followers', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Unable to reach the server.');
  await expect(page.getByText('Member 1', { exact: true })).toHaveCount(1);
  await expect(page.getByText('Showing 20 of 21 followers', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'No followers yet', exact: true })).toHaveCount(0);
  failing = false;
  await page.getByRole('alert').getByRole('button', { name: 'Try again', exact: true }).click();
  await expect(page.getByText('Member 21', { exact: true })).toHaveCount(1);
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(
    page.getByRole('status').filter({ hasText: /reached the end of this list/i })
  ).toBeVisible();
  expect(requestedPages.filter(number => number === 1)).toHaveLength(1);
  expect(requestedPages.slice(1).every(number => number === 2)).toBe(true);
});

test('real scrolling into the feed footer loads the next page without clicking', async ({
  page,
  api,
}) => {
  await page.setViewportSize({ width: 390, height: 620 });
  const cards = postCopies(api.post, 4);
  for (let index = 0; index < 3; index++) {
    cards[index] = {
      ...cards[index],
      content: `${cards[index].content}\n\n${'This longer update keeps the feed footer below the initial viewport. '.repeat(12)}`,
    };
  }
  const pending = deferred();
  const requestedPages: number[] = [];
  api.handlers.set('GET /posts/feed', async route => {
    const url = new URL(route.request().url());
    const pageNumber = Number(url.searchParams.get('page'));
    const limit = Number(url.searchParams.get('limit'));
    requestedPages.push(pageNumber);
    if (pageNumber === 2) await pending.promise;
    await route.fulfill({
      json: pageOf(
        pageNumber === 1 ? cards.slice(0, 3) : cards.slice(3),
        pageNumber,
        limit,
        4,
        pageNumber === 1
      ),
    });
  });
  try {
    await page.goto('/');
    await expect(page.getByText(cards[0].content, { exact: true })).toBeVisible();
    expect(await page.evaluate(() => typeof IntersectionObserver)).toBe('function');
    const more = page.getByRole('button', { name: 'Load more posts', exact: true });
    await expect(more).not.toBeInViewport();
    expect(requestedPages).toEqual([1]);
    await more.scrollIntoViewIfNeeded();
    await expect.poll(() => requestedPages).toEqual([1, 2]);
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    await expect(page.getByRole('button', { name: /^Loading more/ })).toBeDisabled();
    pending.resolve();
    await expect(page.getByText(cards[3].content, { exact: true })).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: /all caught up/i })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Load more posts', exact: true })).toHaveCount(0);
    expect(requestedPages).toEqual([1, 2]);
  } finally {
    pending.resolve();
  }
});
