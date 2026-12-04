import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import { User, Location, Ticket, categories, priorities } from './db.js';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const upload = multer({ limits: { fileSize: 3 * 1024 * 1024, files: 1, fields: 6, fieldSize: 8192 } }).single('photo');
const clean = value => typeof value === 'string' ? value.trim() : '';
const fail = (status, message) => Object.assign(new Error(message), { status });
const account = user => ({ id: user.id, name: user.name, email: user.email, role: user.role });
const accessible = user => user.role === 'admin' ? {} : { [user.role]: user.id };

function image(file) {
  if (!file) return undefined;
  const bytes = file.buffer;
  if (bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) return { data: bytes, type: 'image/png' };
  if (bytes.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex'))) return { data: bytes, type: 'image/jpeg' };
  if (bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP') return { data: bytes, type: 'image/webp' };
  throw fail(400, 'Upload a PNG, JPEG or WebP image.');
}
function details(query) {
  return query.populate('location').populate('student technician', 'name');
}

export function createApp({ secret, demo = false }) {
  const app = express();
  if (process.env.TRUST_PROXY_HOPS) app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS));
  app.disable('x-powered-by');
  app.use(helmet({ contentSecurityPolicy: { directives: { 'img-src': ["'self'", 'data:', 'blob:'], 'script-src': ["'self'", "'sha256-0WfrlNSYT2ftcArKh3h9G/BXrEDXz9Fw+XTodipJmu4='"] } } }));
  app.use(express.json({ limit: '24kb' }));
  const api = express.Router();
  app.use('/api', api);
  api.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 35, message: { error: 'Too many attempts. Try again later.' } });

  const session = (res, user) => res.json({
    user: account(user), token: jwt.sign({}, secret, { subject: user.id, expiresIn: '8h', algorithm: 'HS256' }),
  });
  api.get('/health', (_req, res) => {
    const ready = mongoose.connection.readyState === 1;
    res.status(ready ? 200 : 503).json({ ok: ready });
  });
  api.get('/config', (_req, res) => res.json({ demo, categories, priorities }));
  api.post('/auth/register', limiter, async (req, res) => {
    const { name, email, password } = req.body || {};
    if (clean(name).length < 2 || clean(name).length > 80 || clean(email).length > 254 ||
      !/^\S+@\S+\.\S+$/.test(clean(email)) || typeof password !== 'string' || password.length < 12 ||
      Buffer.byteLength(password) > 72) throw fail(400, 'Enter a valid name, email and a password of at least 12 characters (maximum 72 bytes).');
    const user = await User.create({ name: clean(name), email: clean(email).toLowerCase(), password: await bcrypt.hash(password, 12), role: 'student' });
    session(res.status(201), user);
  });
  api.post('/auth/login', limiter, async (req, res) => {
    const { email, password } = req.body || {};
    if (typeof password !== 'string' || Buffer.byteLength(password) > 72) throw fail(401, 'Invalid email or password.');
    const user = await User.findOne({ email: clean(email).toLowerCase() }).select('+password');
    if (!user || !(await bcrypt.compare(password, user.password))) throw fail(401, 'Invalid email or password.');
    session(res, user);
  });
  api.use(async (req, _res, next) => {
    let id;
    try {
      const header = req.get('authorization') || '';
      if (!header.startsWith('Bearer ')) throw new Error();
      id = jwt.verify(header.slice(7), secret, { algorithms: ['HS256'] }).sub;
    } catch { throw fail(401, 'Please sign in to continue.'); }
    req.user = await User.findById(id);
    if (!req.user) throw fail(401, 'This account is unavailable.');
    next();
  });
  const role = allowed => (req, _res, next) => {
    if (req.user.role !== allowed) throw fail(403, 'This action requires the ' + allowed + ' role.');
    next();
  };
  const getTicket = async (req, photoField) => {
    if (!mongoose.isObjectIdOrHexString(req.params.id)) throw fail(404, 'Ticket not found.');
    const query = Ticket.findOne({ ...accessible(req.user), _id: req.params.id });
    if (photoField) query.select('+' + photoField);
    const ticket = await query;
    if (!ticket) throw fail(404, 'Ticket not found.');
    return ticket;
  };
  const saveEvent = async (req, ticket, note) => {
    ticket.history.push({ status: ticket.status, actor: req.user.name, note });
    await ticket.save();
    return details(Ticket.findById(ticket.id));
  };

  api.get('/me', (req, res) => res.json(account(req.user)));
  api.get('/locations', async (_req, res) => res.json(await Location.find().sort({ building: 1, room: 1 })));
  api.get('/technicians', role('admin'), async (_req, res) => res.json(await User.find({ role: 'technician' }, 'name').sort({ name: 1 })));
  api.get('/tickets', async (req, res) => res.json(await details(Ticket.find(accessible(req.user)).sort({ createdAt: -1 }))));
  api.post('/tickets', role('student'), upload, async (req, res) => {
    const { title, description, category, location } = req.body || {};
    if (clean(title).length < 5 || clean(title).length > 100 || clean(description).length < 10 ||
      clean(description).length > 1600 || !categories.includes(category) || !mongoose.isObjectIdOrHexString(location) ||
      !(await Location.exists({ _id: location }))) throw fail(400, 'Check the title, description, category and location.');
    const issuePhoto = image(req.file);
    const ticket = await Ticket.create({
      title: clean(title), description: clean(description), category, location, student: req.user.id,
      issuePhoto, hasIssuePhoto: Boolean(issuePhoto), history: [{ status: 'Reported', actor: req.user.name, note: 'Issue reported' }],
    });
    res.status(201).json(await details(Ticket.findById(ticket.id)));
  });
  api.get('/tickets/:id/photos/:kind', async (req, res) => {
    const field = { issue: 'issuePhoto', repair: 'repairPhoto' }[req.params.kind];
    if (!['issuePhoto', 'repairPhoto'].includes(field)) throw fail(404, 'Photo not found.');
    const ticket = await getTicket(req, field);
    if (!ticket[field]) throw fail(404, 'Photo not found.');
    res.type(ticket[field].type).send(ticket[field].data);
  });
  api.patch('/tickets/:id/assign', role('admin'), async (req, res) => {
    const { technicianId, priority } = req.body || {};
    if (!priorities.includes(priority) || !mongoose.isObjectIdOrHexString(technicianId)) throw fail(400, 'Select a technician and priority.');
    const technician = await User.findOne({ _id: technicianId, role: 'technician' });
    if (!technician) throw fail(400, 'Select a valid technician.');
    const ticket = await getTicket(req);
    if (ticket.status === 'Resolved') throw fail(409, 'A resolved ticket must be reopened before assignment.');
    ticket.status = 'Assigned';
    ticket.technician = technician.id;
    ticket.priority = priority;
    res.json(await saveEvent(req, ticket, 'Assigned to ' + technician.name + ' • ' + priority + ' priority'));
  });
  api.patch('/tickets/:id/status', role('technician'), upload, async (req, res) => {
    const ticket = await getTicket(req);
    const { status, note } = req.body || {};
    if (!['In Progress', 'Resolved'].includes(status)) throw fail(400, 'Choose a valid status.');
    if ({ Assigned: 'In Progress', 'In Progress': 'Resolved' }[ticket.status] !== status) throw fail(409, 'Follow the ticket workflow in order.');
    const description = clean(note);
    if (description.length > 500) throw fail(400, 'Keep the note within 500 characters.');
    if (status === 'Resolved') {
      const repairPhoto = image(req.file);
      if (!repairPhoto || description.length < 5) throw fail(400, 'Add a repair note and photo.');
      ticket.repairPhoto = repairPhoto;
      ticket.hasRepairPhoto = true;
    } else if (req.file) throw fail(400, 'Attach repair proof when resolving the ticket.');
    ticket.status = status;
    res.json(await saveEvent(req, ticket, description || 'Work started'));
  });
  api.patch('/tickets/:id/reopen', role('student'), async (req, res) => {
    const ticket = await getTicket(req);
    const note = clean(req.body?.note);
    if (ticket.status !== 'Resolved') throw fail(409, 'Only resolved tickets can be reopened.');
    if (note.length < 5 || note.length > 500) throw fail(400, 'Enter a reopening reason of 5–500 characters.');
    ticket.status = 'Reported';
    ticket.technician = null;
    ticket.hasRepairPhoto = false;
    ticket.set('repairPhoto', undefined);
    ticket.markModified('repairPhoto');
    res.json(await saveEvent(req, ticket, 'Reopened: ' + note));
  });
  api.use((_req, _res, next) => next(fail(404, 'API endpoint not found.')));
  app.use(express.static(dist));
  app.get('/', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  app.use((error, _req, res, _next) => {
    if (error instanceof multer.MulterError) return res.status(400).json({ error: 'Upload one photo up to 3 MB.' });
    if (error.name === 'VersionError') return res.status(409).json({ error: 'This ticket changed. Refresh and try again.' });
    if (error.code === 11000) return res.status(409).json({ error: 'That email is already registered.' });
    const status = error.status || 500;
    if (status >= 500) console.error(error.name);
    res.status(status).json({ error: status < 500 ? error.message : 'CampusFix could not complete the request.' });
  });
  return app;
}
