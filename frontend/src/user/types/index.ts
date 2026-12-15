export type FriendshipStatus = 'NONE' | 'PENDING_SENT' | 'PENDING_RECEIVED' | 'FRIENDS';

export interface User {
  id: string;
  name: string;
  username: string;
  email: string;
  avatar?: string;
  cover?: string;
  bio: string;
  location: string;
  role: 'user' | 'admin' | 'USER' | 'ADMIN';
  followersCount: number;
  followingCount: number;
  isFollowing: boolean;
  friendshipStatus?: FriendshipStatus;
}

export type PostAuthor = Pick<User, 'id' | 'name' | 'username' | 'avatar'>;
export type PostPrivacy = 'PUBLIC' | 'FRIENDS' | 'PRIVATE';

export interface Comment {
  id: string;
  postId: string;
  author: PostAuthor;
  content: string;
  createdAt: string;
  editedAt?: string;
  likesCount?: number;
  isLiked?: boolean;
  replies: Comment[];
}

export interface Post {
  id: string;
  author: PostAuthor;
  content: string;
  privacy?: PostPrivacy;
  image?: string;
  video?: string;
  createdAt: string;
  likesCount: number;
  commentsCount: number;
  isLiked: boolean;
  comments: Comment[];
}

export interface Notification {
  id: string;
  actor: {
    id: string;
    name: string;
    avatar?: string;
  };
  type:
    | 'POST_LIKE'
    | 'POST_COMMENT'
    | 'COMMENT_REPLY'
    | 'NEW_FOLLOWER'
    | 'FRIEND_REQUEST'
    | 'FRIEND_ACCEPTED'
    | 'FRIEND_REMOVED'
    | 'SYSTEM'
    | 'WARNING';
  message: string;
  createdAt: string;
  read: boolean;
  targetUrl: string;
}

export interface NotificationListResponse {
  data: Notification[];
  meta: { page: number; limit: number; total: number; hasMore: boolean };
}

export interface UnreadCountResponse {
  count: number;
}

export interface Message {
  id: string;
  senderId: string;
  content: string;
  createdAt: string;
}

export interface Conversation {
  id: string;
  participant: User;
  messages: Message[];
  unreadCount: number;
}

export interface Paginated<T> {
  data: T[];
  meta: { page: number; limit: number; total: number; hasMore: boolean };
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface ApiErrorShape {
  message: string;
  status: number;
}

export interface LoginInput {
  email: string;
  password: string;
}
export interface RegisterInput extends LoginInput {
  name: string;
  username: string;
}
export interface UpdateProfileInput {
  name: string;
  username: string;
  bio: string;
  location: string;
  avatar?: string;
  cover?: string;
}
export interface CreatePostInput {
  content: string;
  privacy?: PostPrivacy;
  image?: string;
  mediaId?: string;
}

export interface ForgotPasswordResponse {
  message: string;
  resetToken?: string;
  expiresAt?: number;
}

export interface ResetPasswordInput {
  token: string;
  password: string;
}

export interface CommentLikeResult {
  id: string;
  isLiked: boolean;
  likesCount: number;
}

export interface ReportPostInput {
  type: 'POST';
  targetId: string;
  reason: string;
}

export interface ReportSubmission {
  id: string;
  message?: string;
}
