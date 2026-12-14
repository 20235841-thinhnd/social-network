import type {
  AuthResponse,
  Comment,
  CommentLikeResult,
  Paginated,
  Post,
  PostAuthor,
  PostPrivacy,
  ReportSubmission,
  User,
} from '../../types';
import { normalizePage } from '../../utils/pagination';

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw { status: 502, message: 'The server returned an invalid response. Please try again.' };
  }
  return value as Record<string, unknown>;
}

function idOf(value: Record<string, unknown>) {
  const id = value.id ?? value._id;
  if (typeof id !== 'string' || !id) {
    throw { status: 502, message: 'The server returned a record without an ID.' };
  }
  return id;
}

const text = (value: unknown, fallback = '') => (typeof value === 'string' ? value : fallback);
const count = (value: unknown) =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : 0;

export function mapUserResponse(value: unknown): User {
  const user = record(value);
  const friendshipStatus = user.friendshipStatus;
  return {
    id: idOf(user),
    name: text(user.name, 'User'),
    username: text(user.username),
    email: text(user.email),
    avatar: text(user.avatar),
    cover: text(user.cover),
    bio: text(user.bio),
    location: text(user.location),
    role: user.role === 'ADMIN' || user.role === 'admin' ? 'ADMIN' : 'USER',
    followersCount: count(user.followersCount),
    followingCount: count(user.followingCount),
    isFollowing: user.isFollowing === true,
    ...(friendshipStatus === 'NONE' ||
    friendshipStatus === 'PENDING_SENT' ||
    friendshipStatus === 'PENDING_RECEIVED' ||
    friendshipStatus === 'FRIENDS'
      ? { friendshipStatus }
      : {}),
  };
}

function mapAuthorResponse(value: unknown): PostAuthor {
  const author = record(value);
  return {
    id: idOf(author),
    name: text(author.name, 'User'),
    username: text(author.username),
    avatar: text(author.avatar),
  };
}

export function mapListResponse<T>(value: unknown, map: (item: unknown) => T): T[] {
  if (!Array.isArray(value)) {
    throw { status: 502, message: 'The server returned an invalid list. Please try again.' };
  }
  return value.map(map);
}

export function mapPageResponse<T extends { id: string }>(
  value: unknown,
  map: (item: unknown) => T,
  page: number,
  limit: number
): Paginated<T> {
  if (Array.isArray(value)) return normalizePage(mapListResponse(value, map), page, limit);
  const result = record(value);
  return normalizePage(
    { data: mapListResponse(result.data, map), meta: result.meta as Paginated<T>['meta'] },
    page,
    limit
  );
}

export function mapCommentResponse(value: unknown): Comment {
  const comment = record(value);
  return {
    id: idOf(comment),
    postId: text(comment.postId),
    author: mapAuthorResponse(comment.author),
    content: text(comment.content),
    createdAt: text(comment.createdAt),
    ...(typeof comment.editedAt === 'string' ? { editedAt: comment.editedAt } : {}),
    likesCount: count(comment.likesCount),
    // BE 2 does not return the viewer's like state on reads yet. Keep it unknown.
    ...(typeof comment.isLiked === 'boolean' ? { isLiked: comment.isLiked } : {}),
    replies: mapListResponse(comment.replies ?? [], mapCommentResponse),
  };
}

export function mapCommentLikeResponse(value: unknown): CommentLikeResult {
  const result = record(value);
  if (
    typeof result.isLiked !== 'boolean' ||
    !Number.isSafeInteger(result.likesCount) ||
    Number(result.likesCount) < 0
  ) {
    throw { status: 502, message: 'The server returned an invalid like result.' };
  }
  return { id: idOf(result), isLiked: result.isLiked, likesCount: Number(result.likesCount) };
}

export function mapPostResponse(value: unknown): Post {
  const post = record(value);
  const privacy = post.privacy ?? 'PUBLIC';
  if (!['PUBLIC', 'FRIENDS', 'PRIVATE'].includes(String(privacy))) {
    throw { status: 502, message: 'The server returned an invalid post audience.' };
  }
  return {
    id: idOf(post),
    author: mapAuthorResponse(post.author),
    content: text(post.content),
    privacy: privacy as PostPrivacy,
    image: text(post.image),
    video: text(post.video),
    createdAt: text(post.createdAt),
    likesCount: count(post.likesCount),
    commentsCount: count(post.commentsCount),
    isLiked: post.isLiked === true,
    comments: mapListResponse(post.comments ?? [], mapCommentResponse),
  };
}

export function mapAuthResponse(value: unknown): AuthResponse {
  const result = record(value);
  if (typeof result.token !== 'string' || !result.token || result.token.startsWith('mock-jwt-')) {
    throw { status: 502, message: 'The server did not return a valid sign-in session.' };
  }
  return { token: result.token, user: mapUserResponse(result.user) };
}

export function mapReportResponse(value: unknown): ReportSubmission {
  const result = record(value);
  return { id: idOf(result), message: text(result.message) || undefined };
}
