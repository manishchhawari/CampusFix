import 'dotenv/config';
import mongoose from 'mongoose';

const { Schema } = mongoose;
export const statuses = ['Reported', 'Assigned', 'In Progress', 'Resolved'];
export const priorities = ['Normal', 'High', 'Urgent'];
export const categories = ['Classroom equipment', 'Electrical', 'IT & Wi-Fi', 'Plumbing', 'Furniture', 'Other'];
const user = new Schema({
  name: { type: String, required: true },
  email: { type: String, unique: true, required: true },
  password: { type: String, required: true, select: false },
  role: { type: String, enum: ['student', 'admin', 'technician'], required: true },
});
const location = new Schema({
  code: { type: String, unique: true, required: true },
  building: { type: String, required: true },
  room: { type: String, required: true },
});
const photo = new Schema({ data: Buffer, type: String }, { _id: false });
const event = new Schema({
  status: String, actor: String, note: String,
  at: { type: Date, default: Date.now },
}, { _id: false });
const ticket = new Schema({
  title: String, description: String, category: String,
  location: { type: Schema.Types.ObjectId, ref: 'Location', required: true },
  student: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  technician: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  status: { type: String, enum: statuses, default: 'Reported' },
  priority: { type: String, enum: priorities, default: 'Normal' },
  issuePhoto: { type: photo, select: false },
  repairPhoto: { type: photo, select: false },
  hasIssuePhoto: { type: Boolean, default: false },
  hasRepairPhoto: { type: Boolean, default: false },
  history: [event],
}, { timestamps: true, optimisticConcurrency: true });
ticket.index({ student: 1, createdAt: -1 });
ticket.index({ technician: 1, createdAt: -1 });

export const User = mongoose.model('User', user);
export const Location = mongoose.model('Location', location);
export const Ticket = mongoose.model('Ticket', ticket);
export async function connect(uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/campusfix') {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  await Promise.all([User.init(), Location.init(), Ticket.init()]);
}
