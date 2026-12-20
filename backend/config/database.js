import mongoose from 'mongoose';
import dotenv from 'dotenv';

dotenv.config();

let cached = global._mongooseCache;
if (!cached) {
  cached = global._mongooseCache = { conn: null, promise: null };
}

const connectDB = async () => {
  if (cached.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
  }

  if (!process.env.MONGODB_URI) {
    const msg = 'MONGODB_URI environment variable is not set.';
    console.error('❌ MongoDB connection failed:', msg);
    if (process.env.VERCEL) throw new Error(msg);
    process.exit(1);
  }

  if (!cached.promise) {
    cached.promise = mongoose
      .connect(process.env.MONGODB_URI, {
        dbName: process.env.DB_NAME || 'dhobi_service'
      })
      .then((m) => {
        console.log(`✅ MongoDB connected: ${m.connection.host}`);
        return m;
      })
      .catch((err) => {
        cached.promise = null;
        console.error('❌ MongoDB connection failed:', err.message);
        if (!process.env.VERCEL) {
          process.exit(1);
        }
        throw err;
      });
  }

  cached.conn = await cached.promise;
  return cached.conn;
};

export default connectDB;
