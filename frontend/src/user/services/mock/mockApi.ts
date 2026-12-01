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
  ReportPostInput,
} from '../../types';
import { TOKEN_KEY } from '../../constants/config';
import { createSocialState } from './socialState';
import { saveMockPostReport } from './reportsStore';
import { removeCommentTree } from '../../utils/comments';
import { MAX_REPORT_REASON_LENGTH } from '../../constants/reportReasons';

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
  author: projectUser(comment.author, viewerId),
  replies: comment.replies.map(reply => projectComment(reply, viewerId)),
});
const projectPost = (post: Post, viewerId: string): Post => ({
  ...post,
  author: projectUser(post.author, viewerId),
  ...social.postState(post.id, viewerId),
  comments: post.comments.map(comment => projectComment(comment, viewerId)),
});
const findComment = (comments: Comment[], id: string): Comment | undefined => {
  for (const comment of comments) {
    if (comment.id === id) return comment;
    const reply = findComment(comment.replies, id);
    if (reply) return reply;
  }
};

export const mockApi = {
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
  forgotPassword: (email: string) => wait({ message: `Reset instructions prepared for ${email}` }),
  async feed(page: number, limit: number): Promise<Paginated<Post>> {
    const viewerId = currentUserId;
    const sorted = [...posts].sort(
      (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) || b.id.localeCompare(a.id)
    );
    const start = (page - 1) * limit;
    return wait({
      data: sorted.slice(start, start + limit).map(post => projectPost(post, viewerId)),
      meta: { page, limit, total: sorted.length, hasMore: start + limit < sorted.length },
    });
  },
  async createPost(input: CreatePostInput) {
    const post: Post = {
      id: `p${Date.now()}`,
      author: findUser(currentUserId) ?? users[0],
      content: input.content,
      image: input.image,
      createdAt: new Date().toISOString(),
      likesCount: 0,
      commentsCount: 0,
      isLiked: false,
      comments: [],
    };
    posts.unshift(post);
    return wait(projectPost(post, currentUserId));
  },
  async updatePost(id: string, content: string) {
    const post = posts.find(p => p.id === id) ?? fail('Post not found', 404);
    post.content = content;
    return wait(projectPost(post, currentUserId));
  },
  async deletePost(id: string) {
    const index = posts.findIndex(p => p.id === id);
    if (index < 0) fail('Post not found', 404);
    posts.splice(index, 1);
    return wait({ success: true });
  },
  async toggleLike(id: string) {
    const post = posts.find(p => p.id === id) ?? fail('Post not found', 404);
    const viewerId = currentUserId;
    social.toggleLike(id, viewerId);
    return wait(projectPost(post, viewerId));
  },
  async comment(postId: string, content: string, parentId?: string) {
    const post = posts.find(p => p.id === postId) ?? fail('Post not found', 404);
    const comment = {
      id: `c${Date.now()}`,
      postId,
      author: findUser(currentUserId) ?? users[0],
      content,
      createdAt: new Date().toISOString(),
      replies: [],
    };
    if (parentId) {
      const parent = findComment(post.comments, parentId) ?? fail('Comment not found', 404);
      parent.replies.push(comment);
    } else post.comments.push(comment);
    post.commentsCount += 1;
    return wait(projectComment(comment, currentUserId));
  },
  async deleteComment(id: string) {
    const viewer = requireViewer();
    const post =
      posts.find(post => Boolean(findComment(post.comments, id))) ??
      fail('Comment not found.', 404);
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
    const post =
      posts.find(post => post.id === input.targetId) ??
      fail('This post is no longer available.', 404);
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
    return wait(
      posts.filter(p => p.author.id === id).map(post => projectPost(post, currentUserId))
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
    social.toggleFollow(viewerId, id);
    return wait(projectUser(user, viewerId));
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
