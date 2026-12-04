import { randomBytes } from 'node:crypto';
import { connect } from './db.js';
import { seedDemo, seedLocations } from './seed.js';
import { createApp } from './app.js';

try {
  const production = process.env.NODE_ENV === 'production';
  const secret = process.env.JWT_SECRET || (production ? '' : randomBytes(48).toString('hex'));
  const demo = process.env.DEMO_MODE === 'true';
  if (secret.length < 32) throw new Error('Set JWT_SECRET to at least 32 characters.');
  if (production && !process.env.MONGODB_URI) throw new Error('Set MONGODB_URI for deployment.');
  if (production && demo) throw new Error('Public deployments require DEMO_MODE=false.');
  await connect();
  await seedLocations();
  if (demo) await seedDemo();
  const port = Number(process.env.PORT || 4000);
  createApp({ secret, demo }).listen(port, production ? '0.0.0.0' : '127.0.0.1', () => console.log('CampusFix API listening on port ' + port));
} catch (error) {
  console.error('CampusFix startup failed. Check your MongoDB connection and environment settings.', error.name === 'MongooseServerSelectionError' ? '' : error.message);
  process.exit(1);
}
