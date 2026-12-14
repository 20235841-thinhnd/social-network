import { expect, test as base, type Page, type Route } from '@playwright/test';
import type { Post, User } from '../../src/user/types';

const image =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6ZUcAAAAASUVORK5CYII=';

export const upload = {
  name: 'draft.png',
  mimeType: 'image/png',
  buffer: Buffer.from(image, 'base64'),
};

export const uploadUrl = (purpose: string) =>
  `https://media.example.com/${purpose.toLowerCase()}.png`;

type Handler = (route: Route) => Promise<void>;

export class ApiFixture {
  handlers = new Map<string, Handler>();
  user: User = {
    id: 'u2',
    name: 'Noah Williams',
    username: 'noah',
    email: 'noah@example.com',
    bio: 'Original bio',
    location: 'Hanoi',
    role: 'user',
    followersCount: 2,
    followingCount: 1,
    isFollowing: false,
  };
  person: User = {
    ...this.user,
    id: 'u3',
    name: 'Sofia Martinez',
    username: 'sofia',
    email: 'sofia@example.com',
    isFollowing: false,
  };
  post: Post = {
    id: 'p1',
    author: this.user,
    content: 'A deterministic post for API error checks',
    createdAt: '2026-11-26T03:00:00.000Z',
    likesCount: 4,
    commentsCount: 2,
    isLiked: false,
    comments: [
      {
        id: 'c1',
        postId: 'p1',
        author: this.person,
        content: 'Parent comment',
        createdAt: '2026-11-26T03:01:00.000Z',
        replies: [
          {
            id: 'r1',
            postId: 'p1',
            author: this.person,
            content: 'Existing nested reply',
            createdAt: '2026-11-26T03:02:00.000Z',
            replies: [],
          },
        ],
      },
    ],
  };
  posts = [this.post];
  unexpectedRequests: string[] = [];

  async install(page: Page) {
    await page.addInitScript(() => localStorage.setItem('circlo_auth_token', 'api-test-token'));
    await page.route(
      url => url.pathname.startsWith('/api/'),
      async route => {
        const request = route.request();
        const path = new URL(request.url()).pathname.replace(/^\/api/, '');
        const key = `${request.method()} ${path}`;
        const custom = this.handlers.get(key);
        if (custom) return custom(route);
        if (key === 'POST /media/upload') {
          const body = new Response(new Uint8Array(request.postDataBuffer()!), {
            headers: { 'content-type': request.headers()['content-type'] },
          });
          const purpose = String((await body.formData()).get('purpose'));
          return route.fulfill({
            status: 201,
            json: {
              secure_url: uploadUrl(purpose),
              resourceType: 'image',
              ...(purpose === 'POST' ? { mediaId: 'uploaded-media' } : {}),
            },
          });
        }
        if (key === 'GET /auth/me') return route.fulfill({ json: this.user });
        if (key === 'POST /auth/logout') return route.fulfill({ json: { success: true } });
        if (key === 'GET /posts/p1') return route.fulfill({ json: this.post });
        if (key === 'GET /posts/feed') {
          return route.fulfill({
            json: {
              data: this.posts,
              meta: { page: 1, limit: 3, total: this.posts.length, hasMore: false },
            },
          });
        }
        if (key === 'GET /notifications/unread-count') return route.fulfill({ json: { count: 0 } });
        if (key === 'GET /notifications') {
          return route.fulfill({
            json: { data: [], meta: { page: 1, limit: 20, total: 0, hasMore: false } },
          });
        }
        if (key === 'GET /users/u2') return route.fulfill({ json: this.user });
        if (key === 'GET /users/u3') return route.fulfill({ json: this.person });
        if (key === 'GET /users/u2/posts' || key === 'GET /users/u3/posts') {
          return route.fulfill({ json: this.posts });
        }
        if (/^GET \/users\/u[23]\/(followers|following)$/.test(key)) {
          return route.fulfill({ json: [this.person] });
        }
        this.unexpectedRequests.push(key);
        return route.fulfill({ status: 501, json: { message: `Unexpected request: ${key}` } });
      }
    );
  }
}

export const test = base.extend<{ api: ApiFixture; browserErrors: string[] }>({
  browserErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('pageerror', error => errors.push(error.message));
      await use(errors);
      expect(errors, 'Uncaught browser errors, including rejected event handlers').toEqual([]);
    },
    { auto: true },
  ],
  api: async ({ page }, use) => {
    const api = new ApiFixture();
    await api.install(page);
    await use(api);
    expect(api.unexpectedRequests, 'All HTTP calls should be stubbed explicitly').toEqual([]);
  },
});

export { expect };

export function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>(done => {
    resolve = done;
  });
  return { promise, resolve };
}
