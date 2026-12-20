import { getRedisClient } from '@/config/redis';

const ONLINE_USERS_KEY = 'circlo:presence:online_users';
const USER_SOCKETS_PREFIX = 'circlo:presence:user:';
const LAST_SEEN_KEY = 'circlo:presence:last_seen';

export interface PresenceStatus {
  userId: string;
  online: boolean;
  lastSeen: string | null;
}

interface MemoryPresenceStore {
  userSockets: Map<string, Set<string>>;
  lastSeen: Map<string, string>;
}

declare global {
  // eslint-disable-next-line no-var
  var circloPresenceStore: MemoryPresenceStore | undefined;
}

const memoryStore: MemoryPresenceStore =
  global.circloPresenceStore ||
  (global.circloPresenceStore = {
    userSockets: new Map<string, Set<string>>(),
    lastSeen: new Map<string, string>(),
  });

/**
 * Đánh dấu một socket mới của user vừa kết nối.
 * Trả về `becameOnline = true` nếu đây là kết nối đầu tiên của user (chuyển từ offline -> online).
 */
export async function markUserSocketConnected(
  userId: string,
  socketId: string
): Promise<{ becameOnline: boolean; activeSockets: number; lastSeen: string }> {
  const now = new Date().toISOString();
  const redis = getRedisClient();

  if (redis) {
    try {
      const userKey = `${USER_SOCKETS_PREFIX}${userId}`;
      const prevCount = await redis.scard(userKey);
      await redis
        .multi()
        .sadd(userKey, socketId)
        .sadd(ONLINE_USERS_KEY, userId)
        .hset(LAST_SEEN_KEY, userId, now)
        .exec();
      const activeSockets = await redis.scard(userKey);
      return {
        becameOnline: prevCount === 0,
        activeSockets,
        lastSeen: now,
      };
    } catch (err) {
      console.warn('⚠️  Redis presence connect fallback:', err instanceof Error ? err.message : err);
    }
  }

  let sockets = memoryStore.userSockets.get(userId);
  const prevCount = sockets ? sockets.size : 0;
  if (!sockets) {
    sockets = new Set<string>();
    memoryStore.userSockets.set(userId, sockets);
  }
  sockets.add(socketId);
  memoryStore.lastSeen.set(userId, now);

  return {
    becameOnline: prevCount === 0,
    activeSockets: sockets.size,
    lastSeen: now,
  };
}

/**
 * Xóa một socket khi user ngắt kết nối.
 * Trả về `becameOffline = true` nếu đây là kết nối cuối cùng của user (chuyển từ online -> offline).
 */
export async function markUserSocketDisconnected(
  userId: string,
  socketId: string
): Promise<{ becameOffline: boolean; activeSockets: number; lastSeen: string }> {
  const now = new Date().toISOString();
  const redis = getRedisClient();

  if (redis) {
    try {
      const userKey = `${USER_SOCKETS_PREFIX}${userId}`;
      await redis.srem(userKey, socketId);
      const remaining = await redis.scard(userKey);
      await redis.hset(LAST_SEEN_KEY, userId, now);
      if (remaining === 0) {
        await redis.multi().del(userKey).srem(ONLINE_USERS_KEY, userId).exec();
      }
      return {
        becameOffline: remaining === 0,
        activeSockets: remaining,
        lastSeen: now,
      };
    } catch (err) {
      console.warn('⚠️  Redis presence disconnect fallback:', err instanceof Error ? err.message : err);
    }
  }

  const sockets = memoryStore.userSockets.get(userId);
  if (sockets) {
    sockets.delete(socketId);
    if (sockets.size === 0) {
      memoryStore.userSockets.delete(userId);
    }
  }
  const remaining = sockets ? sockets.size : 0;
  memoryStore.lastSeen.set(userId, now);

  return {
    becameOffline: remaining === 0,
    activeSockets: remaining,
    lastSeen: now,
  };
}

export async function isUserOnline(userId: string): Promise<boolean> {
  const redis = getRedisClient();
  if (redis) {
    try {
      const isMember = await redis.sismember(ONLINE_USERS_KEY, userId);
      return isMember === 1;
    } catch (err) {
      console.warn('⚠️  Redis isUserOnline fallback:', err instanceof Error ? err.message : err);
    }
  }
  const sockets = memoryStore.userSockets.get(userId);
  return Boolean(sockets && sockets.size > 0);
}

export async function getAllOnlineUserIds(): Promise<string[]> {
  const redis = getRedisClient();
  if (redis) {
    try {
      return await redis.smembers(ONLINE_USERS_KEY);
    } catch (err) {
      console.warn('⚠️  Redis getAllOnlineUserIds fallback:', err instanceof Error ? err.message : err);
    }
  }
  return Array.from(memoryStore.userSockets.entries())
    .filter(([, sockets]) => sockets.size > 0)
    .map(([userId]) => userId);
}

export async function getPresenceForUsers(userIds: string[]): Promise<Record<string, PresenceStatus>> {
  const uniqueIds = Array.from(new Set(userIds.filter(Boolean)));
  const result: Record<string, PresenceStatus> = {};
  if (uniqueIds.length === 0) return result;

  const redis = getRedisClient();
  if (redis) {
    try {
      const pipeline = redis.pipeline();
      for (const id of uniqueIds) {
        pipeline.sismember(ONLINE_USERS_KEY, id);
        pipeline.hget(LAST_SEEN_KEY, id);
      }
      const replies = await pipeline.exec();
      if (replies) {
        for (let i = 0; i < uniqueIds.length; i++) {
          const id = uniqueIds[i];
          const onlineVal = replies[i * 2]?.[1];
          const lastSeenVal = replies[i * 2 + 1]?.[1];
          result[id] = {
            userId: id,
            online: onlineVal === 1,
            lastSeen: typeof lastSeenVal === 'string' ? lastSeenVal : null,
          };
        }
        return result;
      }
    } catch (err) {
      console.warn('⚠️  Redis getPresenceForUsers fallback:', err instanceof Error ? err.message : err);
    }
  }

  for (const id of uniqueIds) {
    const sockets = memoryStore.userSockets.get(id);
    result[id] = {
      userId: id,
      online: Boolean(sockets && sockets.size > 0),
      lastSeen: memoryStore.lastSeen.get(id) ?? null,
    };
  }
  return result;
}
