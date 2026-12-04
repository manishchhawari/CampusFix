import bcrypt from 'bcryptjs';
import { User, Location, Ticket } from './db.js';

export const locations = [
  ['AC-302', 'Academic Block', 'Room 302'],
  ['AC-204', 'Academic Block', 'Room 204'],
  ['TL-01', 'Technology Block', 'Computer Lab 1'],
  ['LB-01', 'Central Library', 'Reading Hall'],
  ['HR-01', 'Hostel Block', 'Common Room'],
  ['SC-01', 'Student Centre', 'Main Lobby'],
];
export async function seedLocations() {
  await Promise.all(locations.map(([code, building, room]) =>
    Location.updateOne({ code }, { $setOnInsert: { building, room } }, { upsert: true }),
  ));
}
export async function addUser({ name, email, role, password }) {
  const hash = await bcrypt.hash(password, 12);
  await User.updateOne({ email }, { $setOnInsert: { name, role, password: hash } }, { upsert: true });
  return User.findOne({ email });
}
export async function seedDemo() {
  await seedLocations();
  const password = 'CampusFixDemo26!';
  const [student, admin, technician] = await Promise.all([
    addUser({ name: 'Aarav Sharma', email: 'student@campusfix.test', role: 'student', password }),
    addUser({ name: 'Manish Chhawari', email: 'admin@campusfix.test', role: 'admin', password }),
    addUser({ name: 'Kabir Singh', email: 'technician@campusfix.test', role: 'technician', password }),
  ]);
  const samples = [
    { title: 'Wi-Fi drops in Computer Lab 1', code: 'TL-01', category: 'IT & Wi-Fi', status: 'In Progress', priority: 'High', description: 'The connection drops on several workstations during practical sessions.' },
    { title: 'Loose chair in the reading hall', code: 'LB-01', category: 'Furniture', status: 'Assigned', priority: 'Normal', description: 'A chair near the entrance has a loose leg.' },
    { title: 'Flickering light near the whiteboard', code: 'AC-204', category: 'Electrical', status: 'Reported', priority: 'Normal', description: 'The overhead light next to the whiteboard keeps flickering.' },
  ];
  for (const { code, ...sample } of samples) {
    const location = await Location.findOne({ code });
    const history = [{ status: 'Reported', actor: student.name, note: 'Issue reported' }];
    if (sample.status !== 'Reported') history.push({ status: 'Assigned', actor: admin.name, note: 'Assigned to Kabir Singh' });
    if (sample.status === 'In Progress') history.push({ status: sample.status, actor: technician.name, note: 'Checking access point' });
    await Ticket.updateOne({ student: student.id, title: sample.title }, {
      $setOnInsert: { ...sample, location: location.id, history, technician: sample.status === 'Reported' ? null : technician.id },
    }, { upsert: true, timestamps: { updatedAt: false } });
  }
}
