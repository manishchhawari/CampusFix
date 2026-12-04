import mongoose from 'mongoose';
import { connect } from '../server/db.js';
import { addUser, seedLocations } from '../server/seed.js';

try {
  await connect();
  await seedLocations();
  for (const role of ['admin', 'technician']) {
    const prefix = role.toUpperCase();
    const email = process.env[prefix + '_EMAIL']?.trim().toLowerCase();
    const password = process.env[prefix + '_PASSWORD'];
    if (!email && !password) continue;
    if (!email || !/^\S+@\S+\.\S+$/.test(email) || !password || password.length < 12 || Buffer.byteLength(password) > 72) {
      throw new Error(prefix + '_EMAIL and a 12–72 character password are required.');
    }
    const account = await addUser({ name: process.env[prefix + '_NAME'] || prefix, email, role, password });
    if (account.role !== role) throw new Error('The email is already in use for another role.');
    console.log(role + ' account ready');
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
