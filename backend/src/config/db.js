const mongoose = require('mongoose');

let cached = global.__mongooseConn;
if (!cached) {
  cached = global.__mongooseConn = { conn: null, promise: null };
}

/**
 * Connect to MongoDB. The connection is cached on the global object so that
 * serverless invocations (Vercel) reuse the same connection instead of
 * exhausting the connection pool.
 */
async function connectDB(uri = process.env.MONGODB_URI) {
  if (cached.conn) return cached.conn;

  if (!cached.promise) {
    if (!uri) {
      throw new Error('MONGODB_URI is not defined');
    }
    cached.promise = mongoose
      .connect(uri, { maxPoolSize: 10, serverSelectionTimeoutMS: 10000 })
      .then((m) => m);
  }

  cached.conn = await cached.promise;
  return cached.conn;
}

module.exports = connectDB;
