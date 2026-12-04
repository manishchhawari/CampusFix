import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import mongoose from 'mongoose';
import { connect } from '../server/db.js';
import { createApp } from '../server/app.js';
import { seedDemo } from '../server/seed.js';
import { startLocalMongo } from './local-mongo.js';

test('Ticket workflow, role isolation, images and MongoDB restart', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'campusfix-test-'));
  let mongo;
  let server;
  try {
    mongo = await startLocalMongo(dir);
    await connect(mongo.getUri('campusfix_test'));
    await seedDemo();
    server = createApp({ secret: randomBytes(48).toString('hex'), demo: true }).listen(0, '127.0.0.1');
    await new Promise(resolve => server.once('listening', resolve));
    const base = 'http://127.0.0.1:' + server.address().port + '/api';
    async function call(path, status, { token, method = 'GET', data } = {}) {
      const headers = token ? { Authorization: 'Bearer ' + token } : {};
      const json = data && !(data instanceof FormData);
      if (json) headers['Content-Type'] = 'application/json';
      const res = await fetch(base + path, { method, headers, body: json ? JSON.stringify(data) : data });
      assert.equal(res.status, status, path + ' ' + await (res.status === status ? Promise.resolve('') : res.clone().text()));
      return res.headers.get('content-type')?.includes('application/json') ? res.json() : Buffer.from(await res.arrayBuffer());
    }
    async function signIn(role) {
      return (await call('/auth/login', 200, { method: 'POST', data: { email: role + '@campusfix.test', password: 'CampusFixDemo26!' } })).token;
    }
    const [student, admin, tech] = await Promise.all(['student', 'admin', 'technician'].map(signIn));
    const { user, token: secondStudent } = await call('/auth/register', 201, { method: 'POST', data: { name: 'Second Student', email: 'second@example.com', password: 'AnotherPass123!', role: 'admin' } });
    assert.equal(user.role, 'student');
    const [place] = await call('/locations', 200, { token: student });
    const [person] = await call('/technicians', 200, { token: admin });
    const photo = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+XmioAAAAASUVORK5CYII=', 'base64');
    const form = new FormData();
    for (const [key, value] of Object.entries({ title: 'Broken projector in 302', description: 'The projector no longer powers on.', category: 'Classroom equipment', location: place._id })) form.append(key, value);
    form.append('photo', new Blob([photo], { type: 'image/png' }), 'issue.png');
    const initial = await call('/tickets', 201, { token: student, method: 'POST', data: form });
    assert.equal(initial.status, 'Reported');
    assert.equal(initial.issuePhoto, undefined);
    const path = '/tickets/' + initial._id;
    assert.deepEqual(await call('/tickets', 200, { token: secondStudent }), []);
    await call(path + '/photos/issue', 404, { token: secondStudent });
    await call(path + '/photos/issue', 404, { token: tech });
    await call(path + '/assign', 403, { token: student, method: 'PATCH' });
    const assigned = await call(path + '/assign', 200, { token: admin, method: 'PATCH', data: { priority: 'High', technicianId: person._id } });
    assert.equal(assigned.status, 'Assigned');
    assert.deepEqual(await call(path + '/photos/issue', 200, { token: tech }), photo);
    await call(path + '/status', 409, { token: tech, method: 'PATCH', data: { status: 'Resolved' } });
    await call(path + '/status', 200, { token: tech, method: 'PATCH', data: { status: 'In Progress' } });
    const proof = new FormData();
    proof.append('status', 'Resolved');
    proof.append('note', 'Replaced the power cable');
    proof.append('photo', new Blob([photo], { type: 'image/png' }), 'repair.png');
    const resolved = await call(path + '/status', 200, { token: tech, method: 'PATCH', data: proof });
    assert.deepEqual(resolved.history.map(item => item.status), ['Reported', 'Assigned', 'In Progress', 'Resolved']);
    assert.deepEqual(await call(path + '/photos/repair', 200, { token: student }), photo);

    await mongoose.disconnect();
    await mongo.stop();
    mongo = await startLocalMongo(dir);
    await connect(mongo.getUri('campusfix_test'));
    assert.equal((await call('/tickets', 200, { token: student })).find(item => item._id === initial._id).status, 'Resolved');
    assert.deepEqual(await call(path + '/photos/repair', 200, { token: student }), photo);
    const reopened = await call(path + '/reopen', 200, { token: student, method: 'PATCH', data: { note: 'The issue returned.' } });
    assert.equal(reopened.status, 'Reported');
    assert.equal(reopened.technician, null);
    await call(path + '/photos/repair', 404, { token: student });
  } finally {
    if (server) await new Promise(resolve => server.close(resolve));
    await mongoose.disconnect();
    await mongo?.stop();
    await rm(dir, { recursive: true, force: true });
  }
});
