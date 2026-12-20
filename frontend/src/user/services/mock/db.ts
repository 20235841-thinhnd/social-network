import type { Conversation, Notification, Post, User } from '../../types';

const avatar = (seed: string) => `https://i.pravatar.cc/200?u=${seed}`;
const cover = (seed: string) => `https://picsum.photos/seed/${seed}/1400/440`;

export const users: User[] = [
  {
    id: 'u1',
    name: 'Maya Chen',
    username: 'mayac',
    email: 'maya@example.com',
    avatar: avatar('maya'),
    cover: cover('maya'),
    bio: 'Product designer, coffee explorer, and perpetual optimist.',
    location: 'San Francisco, CA',
    role: 'user',
    followersCount: 1248,
    followingCount: 382,
    isFollowing: false,
  },
  {
    id: 'u2',
    name: 'Noah Williams',
    username: 'noahw',
    email: 'noah@example.com',
    avatar: avatar('noah'),
    cover: cover('noah'),
    bio: 'Building thoughtful products and sharing what I learn.',
    location: 'Austin, TX',
    role: 'user',
    followersCount: 834,
    followingCount: 217,
    isFollowing: true,
  },
  {
    id: 'u3',
    name: 'Sofia Martinez',
    username: 'sofiam',
    email: 'sofia@example.com',
    avatar: avatar('sofia'),
    cover: cover('sofia'),
    bio: 'Photographer. Weekend hiker. Always chasing golden hour.',
    location: 'Denver, CO',
    role: 'user',
    followersCount: 2104,
    followingCount: 496,
    isFollowing: true,
  },
  {
    id: 'u4',
    name: 'Ethan Brooks',
    username: 'ethanb',
    email: 'ethan@example.com',
    avatar: avatar('ethan'),
    cover: cover('ethan'),
    bio: 'Engineer and amateur bread baker.',
    location: 'Portland, OR',
    role: 'user',
    followersCount: 612,
    followingCount: 301,
    isFollowing: false,
  },
];

const now = Date.now();
export const posts: Post[] = [
  {
    id: 'p1',
    author: users[1],
    content:
      'Small teams move faster when everyone understands the why. We spent today aligning around the problem before touching a single solution—and it changed the whole conversation.',
    image:
      'https://images.unsplash.com/photo-1787647558589-9ebae495fe18?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080',
    createdAt: new Date(now - 35 * 60_000).toISOString(),
    likesCount: 148,
    commentsCount: 2,
    isLiked: false,
    comments: [
      {
        id: 'c1',
        postId: 'p1',
        author: users[2],
        content: 'This is such an underrated practice. Clarity compounds.',
        createdAt: new Date(now - 20 * 60_000).toISOString(),
        replies: [],
      },
      {
        id: 'c2',
        postId: 'p1',
        author: users[0],
        content: 'Completely agree. The best workshops create shared language.',
        createdAt: new Date(now - 8 * 60_000).toISOString(),
        replies: [],
      },
    ],
  },
  {
    id: 'p2',
    author: users[2],
    content:
      'Found a quiet trail above the clouds this morning. A good reminder that rest can be productive too.',
    image: cover('mountains'),
    createdAt: new Date(now - 3 * 60 * 60_000).toISOString(),
    likesCount: 326,
    commentsCount: 1,
    isLiked: true,
    comments: [
      {
        id: 'c3',
        postId: 'p2',
        author: users[3],
        content: 'That view is unreal. Adding this to my list.',
        createdAt: new Date(now - 2 * 60 * 60_000).toISOString(),
        replies: [],
      },
    ],
  },
  {
    id: 'p3',
    author: users[3],
    content:
      'My first sourdough loaf that actually looks like the photos. Persistence: 1, dense bread: 0.',
    createdAt: new Date(now - 7 * 60 * 60_000).toISOString(),
    likesCount: 84,
    commentsCount: 0,
    isLiked: false,
    comments: [],
  },
  {
    id: 'p4',
    author: users[0],
    content:
      'Sharing a few notes from this week: make room for unstructured thinking, ask the obvious question, and celebrate progress before moving the goalpost.',
    createdAt: new Date(now - 26 * 60 * 60_000).toISOString(),
    likesCount: 201,
    commentsCount: 0,
    isLiked: false,
    comments: [],
  },
];

export const notifications: Notification[] = [
  {
    id: 'n1',
    actor: users[2],
    type: 'POST_LIKE',
    message: 'liked your post',
    createdAt: new Date(now - 12 * 60_000).toISOString(),
    read: false,
    targetUrl: '/?post=p4',
  },
  {
    id: 'n2',
    actor: users[1],
    type: 'POST_COMMENT',
    message: 'commented on your post',
    createdAt: new Date(now - 70 * 60_000).toISOString(),
    read: false,
    targetUrl: '/?post=p4',
  },
  {
    id: 'n3',
    actor: users[3],
    type: 'NEW_FOLLOWER',
    message: 'started following you',
    createdAt: new Date(now - 22 * 60 * 60_000).toISOString(),
    read: true,
    targetUrl: '/profile/u4',
  },
  {
    id: 'n4',
    actor: users[1],
    type: 'COMMENT_REPLY',
    message: 'replied to your comment',
    createdAt: new Date(now - 27 * 60 * 60_000).toISOString(),
    read: true,
    targetUrl: '/?post=p1',
  },
  {
    id: 'n5',
    actor: { id: 'system', name: 'Circlo', avatar: undefined },
    type: 'SYSTEM',
    message: 'Your profile is now fully set up',
    createdAt: new Date(now - 3 * 24 * 60 * 60_000).toISOString(),
    read: true,
    targetUrl: '/settings',
  },
];

export const conversations: Conversation[] = [
  {
    id: 'cv1',
    participant: users[1],
    unreadCount: 2,
    messages: [
      {
        id: 'm1',
        senderId: 'u2',
        content: 'Hey Maya, loved your notes from the workshop.',
        createdAt: new Date(now - 38 * 60_000).toISOString(),
      },
      {
        id: 'm2',
        senderId: 'u1',
        content: 'Thank you! The team brought great energy.',
        createdAt: new Date(now - 32 * 60_000).toISOString(),
      },
      {
        id: 'm3',
        senderId: 'u2',
        content: 'Would love to compare facilitation notes sometime.',
        createdAt: new Date(now - 8 * 60_000).toISOString(),
      },
    ],
  },
  {
    id: 'cv2',
    participant: users[2],
    unreadCount: 0,
    messages: [
      {
        id: 'm4',
        senderId: 'u3',
        content: 'Sending you the trail guide!',
        createdAt: new Date(now - 24 * 60 * 60_000).toISOString(),
      },
    ],
  },
];
