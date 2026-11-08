export interface User {
  id: string;
  name: string;
  username: string;
  email: string;
  avatar?: string;
  cover?: string;
  bio: string;
  location: string;
  role: "user" | "admin" | "USER" | "ADMIN";
  followersCount: number;
  followingCount: number;
  isFollowing: boolean;
}

export interface Comment {
  id: string;
  postId: string;
  author: User;
  content: string;
  createdAt: string;
  replies: Comment[];
}

export interface Post {
  id: string;
  author: User;
  content: string;
  image?: string;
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
  type: "POST_LIKE" | "POST_COMMENT" | "COMMENT_REPLY" | "NEW_FOLLOWER" | "SYSTEM";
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

export interface AdminAlert {
  id: string;
  type: "NEW_REPORT" | "REPORTED_POST" | "SUSPICIOUS_ACTIVITY";
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
  targetUrl: string;
}

export interface AdminResourceRecord {
  id: string;
  primary: string;
  secondary: string;
  status: string;
  createdAt: string;
}

export interface AdminSettings {
  requireReportReview: boolean;
  suspiciousActivityAlerts: boolean;
  maintenanceMode: boolean;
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
  image?: string;
}
