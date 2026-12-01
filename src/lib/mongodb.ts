import dns from 'node:dns';
import mongoose from 'mongoose';

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

declare global {
  var mongooseCache: MongooseCache | undefined;
}

const cached: MongooseCache = globalThis.mongooseCache ?? {
  conn: null,
  promise: null,
};

globalThis.mongooseCache = cached;

function isSrvDnsError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { code?: string; message?: string };
  return (
    e.code === 'ECONNREFUSED' ||
    e.code === 'ENOTFOUND' ||
    e.code === 'ETIMEDOUT' ||
    Boolean(e.message?.includes('querySrv'))
  );
}

async function connectWithDnsFallback(uri: string): Promise<typeof mongoose> {
  const opts = { bufferCommands: false, maxPoolSize: 10 };
  try {
    return await mongoose.connect(uri, opts);
  } catch (err) {
    if (uri.startsWith('mongodb+srv://') && isSrvDnsError(err)) {
      // Fallback to public DNS when local/ISP DNS refuses MongoDB Atlas SRV lookups
      dns.setServers(['8.8.8.8', '1.1.1.1']);
      return await mongoose.connect(uri, opts);
    }
    throw err;
  }
}

/**
 * Connect to MongoDB using a cached Mongoose connection across hot reloads and serverless invocations.
 */
export async function connectDB(): Promise<typeof mongoose> {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    throw new Error(
      'يرجى إضافة رابط قاعدة البيانات MONGODB_URI في ملف .env.local أولاً.'
    );
  }

  if (cached.conn) {
    return cached.conn;
  }

  if (!cached.promise) {
    cached.promise = connectWithDnsFallback(uri);
  }

  try {
    cached.conn = await cached.promise;
  } catch (err) {
    cached.promise = null;
    throw err;
  }

  return cached.conn;
}
