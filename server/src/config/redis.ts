import Redis, { type RedisOptions } from 'ioredis';

const clustered = process.env.CIRCLO_CLUSTER === 'true';

interface RedisRuntime {
  client: Redis | null;
  pubSub?: { pubClient: Redis; subClient: Redis };
  ready: boolean;
  attempted: boolean;
  memoryBlacklist: Map<string, number>;
}

declare global {
  // eslint-disable-next-line no-var
  var circloRedisRuntime: RedisRuntime | undefined;
}

const runtime: RedisRuntime =
  global.circloRedisRuntime ||
  (global.circloRedisRuntime = {
    client: null,
    ready: false,
    attempted: false,
    memoryBlacklist: new Map<string, number>(),
  });

function getRedisUrl(): string | undefined {
  const url = process.env.REDIS_URL?.trim();
  return url ? url : undefined;
}

function buildRedisOptions(): RedisOptions {
  return {
    maxRetriesPerRequest: 2,
    enableReadyCheck: true,
    lazyConnect: true,
    connectTimeout: 4000,
    retryStrategy(times) {
      if (!clustered && times > 3) {
        return null;
      }
      return Math.min(times * 500, 2000);
    },
  };
}

/**
 * Khởi tạo kết nối Redis chính (tự động fallback sang in-memory nếu không có REDIS_URL hoặc Redis không sẵn sàng).
 */
export async function initRedis(): Promise<Redis | null> {
  if (runtime.ready && runtime.client) {
    return runtime.client;
  }

  const redisUrl = getRedisUrl();
  if (!redisUrl) {
    if (!runtime.attempted) {
      runtime.attempted = true;
      console.log('ℹ️  REDIS_URL chưa được cấu hình — chạy Socket.io & Presence ở chế độ in-memory.');
    }
    return null;
  }

  if (runtime.attempted && !runtime.client) {
    return null;
  }

  runtime.attempted = true;

  try {
    const client = new Redis(redisUrl, buildRedisOptions());
    client.on('error', err => {
      if (runtime.ready) {
        console.warn('⚠️  Redis connection warning:', err.message);
      }
      runtime.ready = false;
    });
    client.on('ready', () => {
      runtime.ready = true;
    });
    client.on('end', () => {
      runtime.ready = false;
    });

    await client.connect();
    await client.ping();
    runtime.client = client;
    runtime.ready = true;
    console.log('✅ Connected to Redis');
    return client;
  } catch (err) {
    console.warn(
      `⚠️  Không thể kết nối Redis (${err instanceof Error ? err.message : 'unknown'}) — tự động fallback sang in-memory.`
    );
    if (runtime.client) {
      runtime.client.disconnect();
    }
    runtime.client = null;
    runtime.ready = false;
    return null;
  }
}

export function getRedisClient(): Redis | null {
  return runtime.ready ? runtime.client : null;
}

export function isRedisAvailable(): boolean {
  return Boolean(runtime.ready && runtime.client?.status === 'ready');
}

export function isClusterRedisReady(): boolean {
  return isRedisAvailable() && runtime.pubSub?.pubClient.status === 'ready'
    && runtime.pubSub?.subClient.status === 'ready';
}

/**
 * Tạo cặp pubClient / subClient cho @socket.io/redis-adapter.
 */
export async function createRedisPubSubClients(): Promise<{ pubClient: Redis; subClient: Redis } | null> {
  const main = await initRedis();
  if (!main) return null;

  try {
    const pubClient = main.duplicate();
    const subClient = main.duplicate();

    pubClient.on('error', err => console.warn('⚠️  Redis Pub error:', err.message));
    subClient.on('error', err => console.warn('⚠️  Redis Sub error:', err.message));

    await Promise.all([pubClient.connect(), subClient.connect()]);
    runtime.pubSub = { pubClient, subClient };
    return runtime.pubSub;
  } catch (err) {
    console.warn(
      `⚠️  Không thể khởi tạo Redis Pub/Sub adapter (${err instanceof Error ? err.message : 'unknown'}).`
    );
    return null;
  }
}

const BLACKLIST_PREFIX = 'circlo:jwt:blacklist:';

export async function blacklistToken(token: string, ttlSeconds: number): Promise<void> {
  if (!token || ttlSeconds <= 0) return;
  const redis = getRedisClient();
  if (redis) {
    try {
      await redis.set(`${BLACKLIST_PREFIX}${token}`, '1', 'EX', Math.ceil(ttlSeconds));
      return;
    } catch (err) {
      if (clustered) throw err;
      console.warn('⚠️  Redis blacklistToken fallback:', err instanceof Error ? err.message : err);
    }
  }
  if (clustered) throw new Error('Redis chưa sẵn sàng');
  runtime.memoryBlacklist.set(token, Date.now() + ttlSeconds * 1000);
}

export async function isTokenBlacklisted(token: string): Promise<boolean> {
  if (!token) return false;
  const redis = getRedisClient();
  if (redis) {
    try {
      const exists = await redis.exists(`${BLACKLIST_PREFIX}${token}`);
      return exists === 1;
    } catch (err) {
      if (clustered) throw err;
      console.warn('⚠️  Redis isTokenBlacklisted fallback:', err instanceof Error ? err.message : err);
    }
  }

  if (clustered) throw new Error('Redis chưa sẵn sàng');
  const expiresAt = runtime.memoryBlacklist.get(token);
  if (!expiresAt) return false;
  if (Date.now() > expiresAt) {
    runtime.memoryBlacklist.delete(token);
    return false;
  }
  return true;
}
