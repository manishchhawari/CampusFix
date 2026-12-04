import { mkdir } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import { fileURLToPath } from 'node:url';
import { startLocalMongo } from './local-mongo.js';
import { connect } from '../server/db.js';
import { createApp } from '../server/app.js';
import { addUser, seedDemo } from '../server/seed.js';

let mongo;
let server;
async function stop() {
  server?.close();
  await mongoose.disconnect();
  await mongo?.stop();
}
try {
  const dbPath = new URL('../.demo-data/', import.meta.url);
  await mkdir(dbPath, { recursive: true });
  console.log('Starting local MongoDB. The first run downloads the MongoDB binary.');
  mongo = await startLocalMongo(fileURLToPath(dbPath));
  await connect(mongo.getUri('campusfix'));
  await seedDemo();
  for (const role of ['admin', 'technician']) {
  const prefix = role.toUpperCase();
  const email = process.env[prefix + '_EMAIL']?.trim().toLowerCase();
  const password = process.env[prefix + '_PASSWORD'];

  if (!email || !password || password.length < 12 || Buffer.byteLength(password) > 72) {
    throw new Error(`Set ${prefix}_EMAIL and a password of 12–72 bytes in .env`);
  }

  const account = await addUser({ name: role === 'admin' ? 'MANISH GURJAR' : 'Raman Rao', email, role, password });
  if (account.role !== role) {
    throw new Error(`${email} is already registered as ${account.role}. Use another email.`);
  }
}
  server = createApp({ secret: randomBytes(48).toString('hex'), demo: true }).listen(4100, '127.0.0.1');
  await new Promise((resolve, reject) => { server.once('listening', resolve); server.once('error', reject); });
  console.log('CampusFix is ready at http://127.0.0.1:4100');
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, async () => { await stop(); process.exit(0); });
} catch (error) {
  console.error(error.message);
  console.error('If the automatic database could not start, use the local MongoDB or Atlas setup in README.md.');
  await stop();
  process.exitCode = 1;
}
