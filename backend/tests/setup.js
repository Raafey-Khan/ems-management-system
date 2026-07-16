const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const connectDB = require('../src/config/db');

process.env.JWT_SECRET = 'test-secret';
process.env.JWT_EXPIRES_IN = '1h';

let mongod;

async function setupDB() {
  mongod = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongod.getUri('ems-test');
  // Reset the cached connection used by src/config/db.js and connect eagerly
  global.__mongooseConn = { conn: null, promise: null };
  await connectDB();
}

async function teardownDB() {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
}

async function clearDB() {
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
}

module.exports = { setupDB, teardownDB, clearDB };
