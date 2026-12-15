import type { Locator, Page } from '@playwright/test';
import type { User } from '../../src/user/types';
import { deferred, expect, test } from './fixtures';

function postCard(page: Page, content: string): Locator {
  return page.locator('section').filter({ has: page.getByText(content, { exact: true }) });
}

function personCard(page: Page, name: string): Locator {
  return page.locator('section').filter({ has: page.getByRole('heading', { name, exact: true }) });
}

function commentBody(post: Locator, content: string): Locator {
  return post.getByText(content, { exact: true }).locator('..').locator('..');
}

async function openReport(page: Page, post: Locator) {
  await post.getByRole('button', { name: 'Post actions', exact: true }).click();
  await post.getByRole('button', { name: 'Report post', exact: true }).click();
  return page.getByRole('dialog', { name: 'Report post', exact: true });
}

test('a pending optimistic like stays synchronized between feed and profile, then confirms once', async ({
  page,
  api,
}) => {
  const pending = deferred();
  let requests = 0;
  api.handlers.set('POST /posts/p1/like', async route => {
    requests++;
    await pending.promise;
    api.post.isLiked = true;
    api.post.likesCount = 5;
    await route.fulfill({ json: api.post });
  });

  try {
    await page.goto('/');
    const feedPost = postCard(page, api.post.content);
    await feedPost.getByRole('button', { name: 'Like', exact: true }).click();
    await expect.poll(() => requests).toBe(1);
    await expect(feedPost.getByRole('button', { name: 'Liked', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    await expect(feedPost.getByText('5 likes', { exact: true })).toBeVisible();

    await feedPost.getByRole('link', { name: api.user.name, exact: true }).click();
    await expect(page).toHaveURL(/\/profile\/u2$/);
    const profilePost = postCard(page, api.post.content);
    const like = profilePost.getByRole('button', { name: 'Liked', exact: true });
    await expect(like).toBeDisabled();
    await expect(profilePost.getByText('5 likes', { exact: true })).toBeVisible();
    await like.dispatchEvent('click');
    expect(requests).toBe(1);

    pending.resolve();
    await expect(like).toBeEnabled();
    await expect(like).toHaveAttribute('aria-pressed', 'true');
    await page.locator('aside nav').getByRole('link', { name: 'Home', exact: true }).click();
    await expect(
      postCard(page, api.post.content).getByText('5 likes', { exact: true })
    ).toBeVisible();
    expect(requests).toBe(1);
  } finally {
    pending.resolve();
  }
});

test('follow hides self actions and rolls back the same target after navigation during a pending request', async ({
  page,
  api,
}) => {
  const pending = deferred();
  let requests = 0;
  api.handlers.set('GET /users/search', route => route.fulfill({ json: [api.user, api.person] }));
  api.handlers.set('POST /users/u3/follow', async route => {
    requests++;
    await pending.promise;
    await route.fulfill({
      status: 400,
      json: { message: 'Following is temporarily unavailable.' },
    });
  });

  try {
    await page.goto('/search');
    await page.getByPlaceholder('Search by name or username').fill('people');
    const self = personCard(page, api.user.name);
    await expect(self.getByRole('heading', { name: api.user.name, exact: true })).toBeVisible();
    await expect(self.getByRole('button', { name: /^Follow(ing)?$/ })).toHaveCount(0);
    const person = personCard(page, api.person.name);
    await person.getByRole('button', { name: 'Follow', exact: true }).click();
    await expect.poll(() => requests).toBe(1);
    await expect(person.getByRole('button', { name: 'Following', exact: true })).toBeDisabled();

    await person.getByRole('heading', { name: api.person.name, exact: true }).click();
    await expect(page).toHaveURL(/\/profile\/u3$/);
    const follow = page.getByRole('button', { name: 'Following', exact: true });
    await expect(follow).toBeDisabled();
    await expect(page.getByRole('button', { name: '3 followers', exact: true })).toBeVisible();
    await follow.dispatchEvent('click');
    expect(requests).toBe(1);

    pending.resolve();
    await expect(page.getByRole('button', { name: 'Follow', exact: true })).toBeEnabled();
    await expect(page.getByRole('button', { name: '2 followers', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Following', exact: true })).toHaveCount(0);
    expect(requests).toBe(1);
  } finally {
    pending.resolve();
  }
});

test('parallel follows keep the successful change when another target rolls back', async ({
  page,
  api,
}) => {
  const rejected = deferred();
  const accepted = deferred();
  let other: User = {
    ...api.person,
    id: 'u4',
    name: 'Ethan Brooks',
    username: 'ethan',
    email: 'ethan@example.com',
    followersCount: 3,
  };
  const requests = { rejected: 0, accepted: 0 };
  api.handlers.set('GET /users/search', route => route.fulfill({ json: [api.person, other] }));
  api.handlers.set('POST /users/u3/follow', async route => {
    requests.rejected++;
    await rejected.promise;
    await route.fulfill({ status: 400, json: { message: 'This account cannot be followed.' } });
  });
  api.handlers.set('POST /users/u4/follow', async route => {
    requests.accepted++;
    await accepted.promise;
    other = { ...other, isFollowing: true, followersCount: 4 };
    api.user.followingCount = 2;
    await route.fulfill({ json: other });
  });

  try {
    await page.goto('/search');
    await page.getByPlaceholder('Search by name or username').fill('people');
    await personCard(page, api.person.name)
      .getByRole('button', { name: 'Follow', exact: true })
      .click();
    const second = personCard(page, other.name).getByRole('button', {
      name: 'Follow',
      exact: true,
    });
    await expect(second).toBeEnabled();
    await second.click();
    await expect.poll(() => ({ ...requests })).toEqual({ rejected: 1, accepted: 1 });

    await page
      .locator('aside')
      .getByRole('button', { name: /Noah Williams/ })
      .click();
    await expect(page).toHaveURL(/\/profile\/u2$/);
    await expect(page.getByRole('button', { name: '3 following', exact: true })).toBeVisible();
    rejected.resolve();
    await expect(page.getByRole('button', { name: '2 following', exact: true })).toBeVisible();
    accepted.resolve();
    await expect(page.getByRole('button', { name: '2 following', exact: true })).toBeVisible();

    await page.locator('aside nav').getByRole('link', { name: 'Search', exact: true }).click();
    await page.getByPlaceholder('Search by name or username').fill('people');
    await expect(
      personCard(page, api.person.name).getByRole('button', { name: 'Follow', exact: true })
    ).toBeEnabled();
    await expect(
      personCard(page, other.name).getByRole('button', { name: 'Following', exact: true })
    ).toBeEnabled();
    expect(requests).toEqual({ rejected: 1, accepted: 1 });
  } finally {
    rejected.resolve();
    accepted.resolve();
  }
});

test('reporting requires a reason, cancellation sends nothing, and own posts have no report action', async ({
  page,
  api,
}) => {
  api.post.author = api.person;
  const own = {
    ...api.post,
    id: 'own',
    author: api.user,
    content: 'My own post cannot be reported',
  };
  api.posts = [api.post, own];
  const payloads: unknown[] = [];
  api.handlers.set('POST /reports', async route => {
    payloads.push(route.request().postDataJSON());
    await route.fulfill({ json: { id: 'unexpected-report' } });
  });
  await page.goto('/');
  const ownPost = postCard(page, own.content);
  await ownPost.getByRole('button', { name: 'Post actions', exact: true }).click();
  await expect(ownPost.getByRole('button', { name: 'Edit post', exact: true })).toBeVisible();
  await expect(ownPost.getByRole('button', { name: 'Report post', exact: true })).toHaveCount(0);
  await ownPost.getByRole('button', { name: 'Post actions', exact: true }).click();

  const dialog = await openReport(page, postCard(page, api.post.content));
  await dialog.getByRole('button', { name: 'Submit report', exact: true }).click();
  await expect(dialog.getByRole('alert')).toContainText('Choose a reason');
  await dialog.getByRole('combobox', { name: 'Reason', exact: true }).selectOption('Other');
  await dialog.getByRole('button', { name: 'Submit report', exact: true }).click();
  await expect(dialog.getByRole('alert')).toContainText('Tell us why');
  await dialog
    .getByRole('textbox', { name: 'Describe the issue', exact: true })
    .fill('A reason I decided not to send');
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(
    postCard(page, api.post.content).getByText(api.post.content, { exact: true })
  ).toBeVisible();
  expect(payloads).toHaveLength(0);
});

test('a report locks dismissal while pending, retains its reason on failure, and confirms a successful retry', async ({
  page,
  api,
}) => {
  api.post.author = api.person;
  const pending = deferred();
  const payloads: unknown[] = [];
  api.handlers.set('POST /reports', async route => {
    payloads.push(route.request().postDataJSON());
    if (payloads.length === 1) {
      await pending.promise;
      await route.fulfill({ status: 400, json: { message: 'Please submit this report again.' } });
      return;
    }
    await route.fulfill({ json: { id: 'report-1' } });
  });

  try {
    await page.goto('/');
    const dialog = await openReport(page, postCard(page, api.post.content));
    const reason = dialog.getByRole('combobox', { name: 'Reason', exact: true });
    const details = dialog.getByRole('textbox', {
      name: 'Additional details (optional)',
      exact: true,
    });
    await reason.selectOption('Spam or misleading content');
    await details.fill('Review this repeated promotion.');
    const submit = dialog.getByRole('button', { name: 'Submit report', exact: true });
    await submit.click();
    await expect.poll(() => payloads.length).toBe(1);
    for (const control of [
      submit,
      reason,
      details,
      dialog.getByRole('button', { name: 'Cancel', exact: true }),
      dialog.getByRole('button', { name: 'Close', exact: true }),
    ]) {
      await expect(control).toBeDisabled();
    }
    await submit.dispatchEvent('click');
    await page.keyboard.press('Escape');
    await page.mouse.click(2, 2);
    await expect(dialog).toBeVisible();
    expect(payloads).toHaveLength(1);

    pending.resolve();
    await expect(dialog.getByRole('alert')).toContainText('Please submit this report again.');
    await expect(reason).toHaveValue('Spam or misleading content');
    await expect(details).toHaveValue('Review this repeated promotion.');
    await expect(submit).toBeEnabled();
    await submit.click();
    await expect(dialog.getByRole('status')).toContainText('Your report has been submitted.');
    expect(payloads).toHaveLength(2);
    expect(payloads[0]).toEqual({
      type: 'POST',
      targetId: 'p1',
      reason: 'Spam or misleading content: Review this repeated promotion.',
    });
    expect(payloads[1]).toEqual(payloads[0]);
    await dialog.getByRole('button', { name: 'Done', exact: true }).click();
    await expect(dialog).toHaveCount(0);
  } finally {
    pending.resolve();
  }
});

test('only own comments offer deletion and cancelling preserves the whole thread without an API call', async ({
  page,
  api,
}) => {
  api.post.comments[0].author = api.user;
  let requests = 0;
  api.handlers.set('DELETE /comments/c1', async route => {
    requests++;
    await route.fulfill({ json: { success: true } });
  });
  await page.goto('/');
  const post = postCard(page, api.post.content);
  await post.getByRole('button', { name: 'Comment', exact: true }).click();
  await expect(post.getByRole('button', { name: 'Delete comment', exact: true })).toHaveCount(1);
  const parent = commentBody(post, 'Parent comment');
  await parent.getByRole('button', { name: 'Delete comment', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Delete this comment?', exact: true });
  await expect(dialog).toContainText('This comment and all its replies');
  await dialog.getByRole('button', { name: 'Keep comment', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(post.getByText('Parent comment', { exact: true })).toBeVisible();
  await expect(post.getByText('Existing nested reply', { exact: true })).toBeVisible();
  await expect(post.getByRole('button', { name: '2 comments', exact: true })).toBeVisible();
  expect(requests).toBe(0);
});

test('failed deletion preserves the thread and retry removes its subtree while retaining a sibling draft', async ({
  page,
  api,
}) => {
  api.post.comments[0].author = api.user;
  api.post.comments.push({
    id: 'c2',
    postId: 'p1',
    author: api.user,
    content: 'Keep this sibling comment',
    createdAt: '2026-11-26T03:03:00.000Z',
    replies: [],
  });
  api.post.commentsCount = 3;
  const pending = deferred();
  let requests = 0;
  api.handlers.set('DELETE /comments/c1', async route => {
    requests++;
    if (requests === 1) {
      await pending.promise;
      await route.fulfill({ status: 400, json: { message: 'This comment could not be deleted.' } });
      return;
    }
    api.post.comments = api.post.comments.filter(comment => comment.id !== 'c1');
    api.post.commentsCount = 1;
    await route.fulfill({ json: { success: true, removedCount: 2 } });
  });

  try {
    await page.goto('/');
    const post = postCard(page, api.post.content);
    await post.getByRole('button', { name: 'Comment', exact: true }).click();
    const sibling = commentBody(post, 'Keep this sibling comment');
    await sibling.getByRole('button', { name: 'Reply', exact: true }).click();
    const draft = sibling.getByRole('textbox', {
      name: 'Write a reply to Noah Williams',
      exact: true,
    });
    await draft.fill('Keep this separate reply draft');
    await commentBody(post, 'Parent comment')
      .getByRole('button', { name: 'Delete comment', exact: true })
      .click();
    const dialog = page.getByRole('dialog', { name: 'Delete this comment?', exact: true });
    const remove = dialog.getByRole('button', { name: 'Delete comment', exact: true });
    await remove.click();
    await expect.poll(() => requests).toBe(1);
    await expect(remove).toBeDisabled();
    await expect(dialog.getByRole('button', { name: 'Keep comment', exact: true })).toBeDisabled();
    await expect(dialog.getByRole('button', { name: 'Close', exact: true })).toBeDisabled();
    await remove.dispatchEvent('click');
    await page.keyboard.press('Escape');
    await page.mouse.click(2, 2);
    await expect(dialog).toBeVisible();
    expect(requests).toBe(1);

    pending.resolve();
    await expect(dialog.getByRole('alert')).toContainText('This comment could not be deleted.');
    await expect(post.getByText('Parent comment', { exact: true })).toBeVisible();
    await expect(post.getByText('Existing nested reply', { exact: true })).toBeVisible();
    await expect(post.getByRole('button', { name: '3 comments', exact: true })).toBeVisible();
    await expect(draft).toHaveValue('Keep this separate reply draft');
    await expect(remove).toBeEnabled();
    await remove.click();
    await expect(dialog).toHaveCount(0);
    await expect(post.getByText('Parent comment', { exact: true })).toHaveCount(0);
    await expect(post.getByText('Existing nested reply', { exact: true })).toHaveCount(0);
    await expect(post.getByText('Keep this sibling comment', { exact: true })).toBeVisible();
    await expect(post.getByRole('button', { name: '1 comments', exact: true })).toBeVisible();
    await expect(draft).toHaveValue('Keep this separate reply draft');
    expect(requests).toBe(2);
  } finally {
    pending.resolve();
  }
});

test('deleting an own nested reply preserves the other author’s parent comment and decrements once', async ({
  page,
  api,
}) => {
  api.post.comments[0].replies[0].author = api.user;
  let requests = 0;
  api.handlers.set('DELETE /comments/r1', async route => {
    requests++;
    api.post.comments[0].replies = [];
    api.post.commentsCount = 1;
    await route.fulfill({ json: { success: true, removedCount: 1 } });
  });
  await page.goto('/');
  const post = postCard(page, api.post.content);
  await post.getByRole('button', { name: 'Comment', exact: true }).click();
  await expect(post.getByRole('button', { name: 'Delete comment', exact: true })).toHaveCount(1);
  await commentBody(post, 'Existing nested reply')
    .getByRole('button', { name: 'Delete comment', exact: true })
    .click();
  const dialog = page.getByRole('dialog', { name: 'Delete this comment?', exact: true });
  await dialog.getByRole('button', { name: 'Delete comment', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(post.getByText('Parent comment', { exact: true })).toBeVisible();
  await expect(post.getByText('Existing nested reply', { exact: true })).toHaveCount(0);
  await expect(post.getByRole('button', { name: '1 comments', exact: true })).toBeVisible();
  await expect(post.getByRole('button', { name: 'Delete comment', exact: true })).toHaveCount(0);
  expect(requests).toBe(1);
});
