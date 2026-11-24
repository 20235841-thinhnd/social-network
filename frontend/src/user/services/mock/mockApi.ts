import { conversations, notifications, posts, users } from './db';
import type {
  AuthResponse,
  CreatePostInput,
  LoginInput,
  Paginated,
  Post,
  RegisterInput,
  UpdateProfileInput,
  User,
} from '../../types';
import { TOKEN_KEY } from '../../constants/config';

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

const saveProfiles = () => localStorage.setItem(PROFILES_KEY, JSON.stringify(users));
const findUser = (id: string) =>
  id === adminAccount.id ? adminAccount : users.find(user => user.id === id);

const wait = <T>(value: T, ms = 260): Promise<T> =>
  new Promise(resolve => setTimeout(() => resolve(structuredClone(value)), ms));
const fail = (message: string, status = 400): never => {
  throw { message, status };
};
let currentUserId = 'u1';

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
    return wait({ token: `mock-jwt-${user.id}`, user });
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
    return wait({ token: `mock-jwt-${user.id}`, user });
  },
  me: () => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token?.startsWith('mock-jwt-')) fail('Your session has expired', 401);
    currentUserId = token!.slice('mock-jwt-'.length);
    return wait(findUser(currentUserId) ?? fail('Your session has expired', 401));
  },
  forgotPassword: (email: string) => wait({ message: `Reset instructions prepared for ${email}` }),
  async feed(page: number, limit: number): Promise<Paginated<Post>> {
    const start = (page - 1) * limit;
    return wait({
      data: posts.slice(start, start + limit),
      meta: { page, limit, total: posts.length, hasMore: start + limit < posts.length },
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
    return wait(post);
  },
  async updatePost(id: string, content: string) {
    const post = posts.find(p => p.id === id) ?? fail('Post not found', 404);
    post.content = content;
    return wait(post);
  },
  async deletePost(id: string) {
    const index = posts.findIndex(p => p.id === id);
    if (index < 0) fail('Post not found', 404);
    posts.splice(index, 1);
    return wait({ success: true });
  },
  async toggleLike(id: string) {
    const post = posts.find(p => p.id === id) ?? fail('Post not found', 404);
    post.isLiked = !post.isLiked;
    post.likesCount += post.isLiked ? 1 : -1;
    return wait(post);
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
      const parent = post.comments.find(c => c.id === parentId) ?? fail('Comment not found', 404);
      parent.replies.push(comment);
    } else post.comments.push(comment);
    post.commentsCount += 1;
    return wait(comment);
  },
  async getUser(id: string) {
    return wait(findUser(id) ?? users.find(u => u.username === id) ?? fail('User not found', 404));
  },
  async updateProfile(input: UpdateProfileInput) {
    const user = findUser(currentUserId) ?? fail('User not found', 404);
    Object.assign(user, input);
    saveProfiles();
    return wait(user);
  },
  async userPosts(id: string) {
    return wait(posts.filter(p => p.author.id === id));
  },
  async searchUsers(query: string) {
    const q = query.toLowerCase();
    return wait(users.filter(u => `${u.name} ${u.username}`.toLowerCase().includes(q)));
  },
  async toggleFollow(id: string) {
    const user = users.find(u => u.id === id) ?? fail('User not found', 404);
    user.isFollowing = !user.isFollowing;
    user.followersCount += user.isFollowing ? 1 : -1;
    return wait(user);
  },
  async connections(id: string, type: 'followers' | 'following') {
    const offset = type === 'followers' ? 0 : 1;
    return wait(users.filter(u => u.id !== id).slice(offset, offset + 3));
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
  getConversations: () => wait(conversations),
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
