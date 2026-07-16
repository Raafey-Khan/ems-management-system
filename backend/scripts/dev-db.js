/**
 * Spins up an in-memory MongoDB on a fixed port for local development
 * when you don't have MongoDB installed. Data is lost on exit.
 *
 * Usage: node scripts/dev-db.js
 * Then set MONGODB_URI=mongodb:// as printed below.
 */
const { MongoMemoryServer } = require('mongodb-memory-server');

async function main() {
  const port = Number(process.env.DEV_DB_PORT) || undefined;
  const mongod = await MongoMemoryServer.create({
    instance: { port, ip: '127.0.0.1' },
  });
  console.log(`In-memory MongoDB running at ${mongod.getUri()}`);
  console.log('Press Ctrl+C to stop.');

  process.on('SIGINT', async () => {
    await mongod.stop();
    process.exit(0);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
