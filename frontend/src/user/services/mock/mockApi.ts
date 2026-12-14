import { conversations, notifications, posts, users } from './db';
import type {
  AuthResponse,
  Comment,
  CreatePostInput,
  LoginInput,
  Paginated,
  Post,
  RegisterInput,
  UpdateProfileInput,
  User,
  UserSettings,
  ReportPostInput,
  PostPrivacy,
  ResetPasswordInput,
} from '../../types';
import { TOKEN_KEY } from '../../constants/config';
import { createSocialState } from './socialState';
import { saveMockPostReport } from './reportsStore';
import { findComment, removeCommentTree } from '../../utils/comments';
import { MAX_REPORT_REASON_LENGTH } from '../../constants/reportReasons';
import { mockCommentLikeState, setMockCommentLike } from './commentLikes';
import {
  createMockReset,
  matchesMockPassword,
  mockResetState,
  resetMockPassword,
} from './passwordReset';

const SETTINGS_KEY = 'circlo_mock_settings_v1';
const loadSettingsMap = (): Record<string, UserSettings> => {
  try {
    return JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}');
  } catch {
    return {};
  }
};
const saveSettingsMap = (map: Record<string, UserSettings>) => {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(map));
};
const PROFILES_KEY = 'circlo_mock_profiles';
const adminAccount: User = {
  ...users[0],
  id: 'ADM-001',
  email: 'admin@circlo.vn',
  role: 'admin',
};

// Only user profiles are stored here; admin retains Hang's existing data store.
try {
  const saved: User[] = JSON.parse(localStorage.getItem(PROFILES_KEY) ?? '[]');
  for (const profile of saved) {
    if (!profile.id || !profile.email || profile.role.toLowerCase() === 'admin') continue;
    const existing = users.find(user => user.id === profile.id);
    if (existing) Object.assign(existing, profile, { role: 'user' });
    else users.push({ ...profile, role: 'user' });
  }
} catch {
  /* Use the seeded profiles if local storage is unavailable. */
}

const saveProfiles = (profiles: User[] = users) =>
  localStorage.setItem(PROFILES_KEY, JSON.stringify(profiles));
const findUser = (id: string) =>
  id === adminAccount.id ? adminAccount : users.find(user => user.id === id);

const wait = <T>(value: T, ms = 260): Promise<T> =>
  new Promise(resolve => setTimeout(() => resolve(structuredClone(value)), ms));
const fail = (message: string, status = 400): never => {
  throw { message, status };
};
let currentUserId = 'u1';
const requireViewer = (): User => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (!token?.startsWith('mock-jwt-')) fail('Your session has expired.', 401);
  return findUser(token!.slice('mock-jwt-'.length)) ?? fail('Your session has expired.', 401);
};
const social = createSocialState({
  getUserIds: () => [...users.map(user => user.id), adminAccount.id],
  getPosts: () => posts,
});
const projectUser = <T extends Pick<User, 'id'>>(user: T, viewerId: string): T => ({
  ...user,
  ...findUser(user.id),
  ...social.userState(user.id, viewerId),
});
const projectComment = (comment: Comment, viewerId: string): Comment => ({
  ...comment,
  ...mockCommentLikeState(comment.id, viewerId),
  author: projectUser(comment.author, viewerId),
  replies: comment.replies.map(reply => projectComment(reply, viewerId)),
});
const projectPost = (post: Post, viewerId: string): Post => ({
  ...post,
  privacy: post.privacy ?? 'PUBLIC',
  author: projectUser(post.author, viewerId),
  ...social.postState(post.id, viewerId),
  comments: post.comments.map(comment => projectComment(comment, viewerId)),
});
const privacyValue = (privacy: PostPrivacy | undefined): PostPrivacy => {
  if (privacy === undefined) return 'PUBLIC';
  if (!['PUBLIC', 'FRIENDS', 'PRIVATE'].includes(privacy)) fail('Choose a valid post audience.');
  return privacy;
};
const canViewPost = (post: Post, viewerId: string): boolean => {
  if (post.author.id === viewerId) return true;
  const author = findUser(post.author.id);
  const viewerFollowsAuthor = social.userState(post.author.id, viewerId).isFollowing;
  if (author?.isPrivate && !viewerFollowsAuthor) return false;
  const privacy = post.privacy ?? 'PUBLIC';
  return (
    privacy === 'PUBLIC' ||
    (privacy === 'FRIENDS' &&
      viewerFollowsAuthor &&
      social.userState(viewerId, post.author.id).isFollowing)
  );
};
const visiblePost = (id: string, viewerId: string): Post =>
  posts.find(post => post.id === id && canViewPost(post, viewerId)) ?? fail('Post not found.', 404);
const commentPost = (id: string, viewerId: string): Post =>
  posts.find(post => canViewPost(post, viewerId) && Boolean(findComment(post.comments, id))) ??
  fail('Comment not found.', 404);

export const mockApi = {
  getPost: (id: string): Promise<Post> => {
    const viewer = requireViewer();
    return wait(projectPost(visiblePost(id, viewer.id), viewer.id));
  },
  async login(input: LoginInput): Promise<AuthResponse> {
    if (!input.email || !input.password) fail('Email and password are required');
    const email = input.email.trim().toLowerCase();
    if (email === adminAccount.email && input.password !== 'admin123') {
      fail('Email or password is incorrect', 401);
    }
    const user =
      email === adminAccount.email
        ? adminAccount
        : (users.find(item => item.email.toLowerCase() === email) ?? findUser('u1')!);
    if (user !== adminAccount && !(await matchesMockPassword(user.id, input.password)))
      fail('Email or password is incorrect', 401);
    currentUserId = user.id;
    return wait({ token: `mock-jwt-${user.id}`, user: projectUser(user, user.id) });
  },
  async register(input: RegisterInput): Promise<AuthResponse> {
    const email = input.email.trim().toLowerCase();
    if (email === adminAccount.email || users.some(user => user.email.toLowerCase() === email))
      fail('An account already uses this email');
    const user: User = {
      id: `u${Date.now()}`,
      name: input.name,
      username: input.username,
      email,
      bio: '',
      location: '',
      role: 'user',
      followersCount: 0,
      followingCount: 0,
      isFollowing: false,
    };
    users.unshift(user);
    saveProfiles();
    currentUserId = user.id;
    return wait({ token: `mock-jwt-${user.id}`, user: projectUser(user, user.id) });
  },
  me: () => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token?.startsWith('mock-jwt-')) fail('Your session has expired', 401);
    currentUserId = token!.slice('mock-jwt-'.length);
    const user = findUser(currentUserId) ?? fail('Your session has expired', 401);
    return wait(projectUser(user, currentUserId));
  },
  forgotPassword: (email: string) => {
    const normalizedEmail = email.trim().toLowerCase();
    const account =
      normalizedEmail === 'user@circlo.vn'
        ? findUser('u1')
        : users.find(user => user.email.toLowerCase() === normalizedEmail);
    return wait(createMockReset(account?.id));
  },
  resetPasswordState: mockResetState,
  resetPassword: async ({ token, password }: ResetPasswordInput) =>
    wait(await resetMockPassword(token, password)),
  async feed(page: number, limit: number): Promise<Paginated<Post>> {
    const viewerId = currentUserId;
    const sorted = posts
      .filter(post => canViewPost(post, viewerId))
      .sort(
        (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) || b.id.localeCompare(a.id)
      );
    const start = (page - 1) * limit;
    return wait({
      data: sorted.slice(start, start + limit).map(post => projectPost(post, viewerId)),
      meta: { page, limit, total: sorted.length, hasMore: start + limit < sorted.length },
    });
  },
  async createPost(input: CreatePostInput) {
    const viewer = requireViewer();
    if (!input.content.trim() && !input.image) fail('Write something or choose an image.');
    const post: Post = {
      id: `p${Date.now()}`,
      author: viewer,
      content: input.content,
      privacy: privacyValue(input.privacy),
      image: input.image,
      createdAt: new Date().toISOString(),
      likesCount: 0,
      commentsCount: 0,
      isLiked: false,
      comments: [],
    };
    posts.unshift(post);
    return wait(projectPost(post, viewer.id));
  },
  async updatePost(id: string, content: string, privacy?: PostPrivacy) {
    const viewer = requireViewer();
    const post = visiblePost(id, viewer.id);
    if (post.author.id !== viewer.id) fail('You can only edit your own posts.', 403);
    if (!content.trim() && !post.image && !post.video) fail('A post cannot be empty.');
    const audience = privacyValue(privacy ?? post.privacy);
    post.content = content;
    post.privacy = audience;
    return wait(projectPost(post, viewer.id));
  },
  async deletePost(id: string) {
    const viewer = requireViewer();
    const post = visiblePost(id, viewer.id);
    if (post.author.id !== viewer.id) fail('You can only delete your own posts.', 403);
    const index = posts.findIndex(p => p.id === id);
    if (index < 0) fail('Post not found', 404);
    posts.splice(index, 1);
    return wait({ success: true });
  },
  async toggleLike(id: string) {
    const viewerId = requireViewer().id;
    const post = visiblePost(id, viewerId);
    social.toggleLike(id, viewerId);
    return wait(projectPost(post, viewerId));
  },
  async comment(postId: string, content: string, parentId?: string) {
    const viewer = requireViewer();
    const post = visiblePost(postId, viewer.id);
    if (!content.trim()) fail('A comment cannot be empty.');
    const comment = {
      id: `c${Date.now()}`,
      postId,
      author: viewer,
      content: content.trim(),
      createdAt: new Date().toISOString(),
      replies: [],
    };
    if (parentId) {
      const parent = findComment(post.comments, parentId) ?? fail('Comment not found', 404);
      parent.replies.push(comment);
    } else post.comments.push(comment);
    post.commentsCount += 1;
    return wait(projectComment(comment, viewer.id));
  },
  async updateComment(id: string, content: string) {
    const viewer = requireViewer();
    const post = commentPost(id, viewer.id);
    const comment = findComment(post.comments, id)!;
    if (comment.author.id !== viewer.id) fail('You can only edit your own comments.', 403);
    if (!content.trim()) fail('A comment cannot be empty.');
    comment.content = content.trim();
    comment.editedAt = new Date().toISOString();
    return wait(projectComment(comment, viewer.id));
  },
  async likeComment(id: string, isLiked: boolean) {
    const viewer = requireViewer();
    commentPost(id, viewer.id);
    if (typeof isLiked !== 'boolean') fail('Choose a valid like state.');
    return wait(setMockCommentLike(id, viewer.id, isLiked));
  },
  async deleteComment(id: string) {
    const viewer = requireViewer();
    const post = commentPost(id, viewer.id);
    const comment = findComment(post.comments, id)!;
    if (comment.author.id !== viewer.id) fail('You can only delete your own comments.', 403);
    const removed = removeCommentTree(post.comments, id);
    post.comments = removed.comments;
    post.commentsCount = Math.max(0, post.commentsCount - removed.removedCount);
    return wait({ success: true, removedCount: removed.removedCount });
  },
  async reportPost(input: ReportPostInput) {
    const viewer = requireViewer();
    if (input.type !== 'POST' || typeof input.targetId !== 'string' || !input.targetId)
      fail('Choose a post to report.', 400);
    const post = visiblePost(input.targetId, viewer.id);
    if (post.author.id === viewer.id) fail('You cannot report your own post.', 400);
    if (
      typeof input.reason !== 'string' ||
      !input.reason.trim() ||
      input.reason.length > MAX_REPORT_REASON_LENGTH
    )
      fail('Enter a report reason of up to 1000 characters.', 400);
    return wait(saveMockPostReport(viewer.id, input));
  },
  async getUser(id: string) {
    const user = findUser(id) ?? users.find(u => u.username === id) ?? fail('User not found', 404);
    return wait(projectUser(user, currentUserId));
  },
  async updateProfile(input: UpdateProfileInput) {
    const user = findUser(currentUserId) ?? fail('User not found', 404);
    const updated = { ...user, ...input };
    try {
      // Persist first so a storage failure cannot change the visible mock data.
      saveProfiles(users.map(profile => (profile.id === user.id ? updated : profile)));
    } catch (error) {
      if (
        error instanceof DOMException &&
        (error.name === 'QuotaExceededError' ||
          error.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
          error.code === 22 ||
          error.code === 1014)
      ) {
        fail(
          "This profile exceeds the demo's browser storage limit. Choose smaller images or remove an image, then try again.",
          413
        );
      }
      fail('Could not save your profile in this browser. Please try again.', 500);
    }
    Object.assign(user, updated);
    return wait(projectUser(user, currentUserId));
  },
  async userPosts(id: string) {
    const owner = findUser(id) ?? users.find(user => user.username === id);
    return wait(
      posts
        .filter(post => post.author.id === owner?.id && canViewPost(post, currentUserId))
        .map(post => projectPost(post, currentUserId))
    );
  },
  async searchUsers(query: string) {
    const q = query.toLowerCase();
    return wait(
      users
        .filter(u => `${u.name} ${u.username}`.toLowerCase().includes(q))
        .map(user => projectUser(user, currentUserId))
    );
  },
  async toggleFollow(id: string) {
    const user = users.find(u => u.id === id) ?? fail('User not found', 404);
    const viewerId = currentUserId;
    social.toggleFollow(viewerId, id, Boolean(user.isPrivate));
    return wait(projectUser(user, viewerId));
  },
  async getFollowRequests() {
    const viewer = requireViewer();
    const requesterIds = social.incomingRequestIds(viewer.id);
    return wait(
      requesterIds
        .map(id => findUser(id))
        .filter((u): u is User => Boolean(u))
        .map(u => ({
          id: u.id,
          requester: projectUser(u, viewer.id),
          createdAt: new Date().toISOString(),
        }))
    );
  },
  async acceptFollowRequest(id: string) {
    const viewer = requireViewer();
    social.acceptFollowRequest(id, viewer.id);
    return wait({
      success: true,
      followersCount: social.userState(viewer.id, viewer.id).followersCount,
    });
  },
  async rejectFollowRequest(id: string) {
    const viewer = requireViewer();
    social.rejectFollowRequest(id, viewer.id);
    return wait({ success: true });
  },
  async getSettings(): Promise<UserSettings> {
    const viewer = requireViewer();
    const map = loadSettingsMap();
    const stored = map[viewer.id];
    return wait({
      isPrivate: Boolean(viewer.isPrivate),
      emailNotifications: stored?.emailNotifications ?? true,
      pushNotifications: stored?.pushNotifications ?? true,
      darkMode: stored?.darkMode ?? false,
    });
  },
  async updateSettings(input: Partial<UserSettings>) {
    const viewer = requireViewer();
    const map = loadSettingsMap();
    const prev = map[viewer.id] ?? {
      isPrivate: Boolean(viewer.isPrivate),
      emailNotifications: true,
      pushNotifications: true,
      darkMode: false,
    };
    const wasPrivate = Boolean(viewer.isPrivate);
    const next: UserSettings = {
      isPrivate: typeof input.isPrivate === 'boolean' ? input.isPrivate : prev.isPrivate,
      emailNotifications:
        typeof input.emailNotifications === 'boolean'
          ? input.emailNotifications
          : prev.emailNotifications,
      pushNotifications:
        typeof input.pushNotifications === 'boolean'
          ? input.pushNotifications
          : prev.pushNotifications,
      darkMode: typeof input.darkMode === 'boolean' ? input.darkMode : prev.darkMode,
    };
    viewer.isPrivate = next.isPrivate;
    if (wasPrivate && !next.isPrivate) {
      social.acceptAllFollowRequests(viewer.id);
    }
    saveProfiles();
    map[viewer.id] = next;
    saveSettingsMap(map);
    return wait({ settings: next, user: projectUser(viewer, viewer.id) });
  },
  async connections(
    id: string,
    type: 'followers' | 'following',
    page: number,
    limit: number
  ): Promise<Paginated<User>> {
    if (!findUser(id)) fail('User not found', 404);
    const viewerId = currentUserId;
    const people = social
      .connectionIds(id, type)
      .map(connectionId => findUser(connectionId))
      .filter((user): user is User => Boolean(user));
    const start = (page - 1) * limit;
    return wait({
      data: people.slice(start, start + limit).map(user => projectUser(user, viewerId)),
      meta: { page, limit, total: people.length, hasMore: start + limit < people.length },
    });
  },
  async getNotifications(page: number, limit: number) {
    const sorted = [...notifications].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    const start = (page - 1) * limit;
    return wait({
      data: sorted.slice(start, start + limit),
      meta: {
        page,
        limit,
        total: sorted.length,
        hasMore: start + limit < sorted.length,
      },
    });
  },
  getNotificationUnreadCount: () =>
    wait({ count: notifications.filter(notification => !notification.read).length }),
  async readNotification(id: string) {
    const notification =
      notifications.find(n => n.id === id) ?? fail('Notification not found', 404);
    notification.read = true;
    return wait(notification);
  },
  async readAllNotifications() {
    notifications.forEach(n => {
      n.read = true;
    });
    return wait({ success: true });
  },
  getConversations: () =>
    wait(
      conversations.map(conversation => ({
        ...conversation,
        participant: projectUser(conversation.participant, currentUserId),
      }))
    ),
  async sendMessage(conversationId: string, content: string) {
    const conversation =
      conversations.find(c => c.id === conversationId) ?? fail('Conversation not found', 404);
    const message = {
      id: `m${Date.now()}`,
      senderId: currentUserId,
      content,
      createdAt: new Date().toISOString(),
    };
    conversation.messages.push(message);
    return wait(message);
  },
};
