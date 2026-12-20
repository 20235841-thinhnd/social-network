import mongoose from 'mongoose';

const MONGODB_URI = process.env.MONGODB_URI;

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

declare global {
  // eslint-disable-next-line no-var
  var mongooseCache: MongooseCache | undefined;
}

let cached: MongooseCache = global.mongooseCache || { conn: null, promise: null };

if (!global.mongooseCache) {
  global.mongooseCache = cached;
}

export async function connectDB(): Promise<typeof mongoose> {
  if (!MONGODB_URI) throw new Error('MONGODB_URI chưa được cấu hình');
  if (cached.conn) {
    return cached.conn;
  }

  if (!cached.promise) {
    const maxPoolSize = Number(process.env.MONGO_MAX_POOL_SIZE || 100);
    if (!Number.isSafeInteger(maxPoolSize) || maxPoolSize < 1) {
      throw new Error('MONGO_MAX_POOL_SIZE phải là số nguyên dương');
    }
    const opts: mongoose.ConnectOptions = {
      // Model.init() can run while the first connection is still opening.
      bufferCommands: true,
      dbName: 'circlo_db',
      maxPoolSize,
      waitQueueTimeoutMS: 5000,
    };

    cached.promise = mongoose.connect(MONGODB_URI, opts).then(m => {
      console.log('✅ Connected to MongoDB (circlo_db)');
      return m;
    });
  }

  try {
    cached.conn = await cached.promise;
  } catch (e) {
    cached.promise = null;
    console.error('❌ MongoDB Connection Error:', e instanceof Error ? e.name : 'Unknown error');
    throw e;
  }

  return cached.conn;
}
