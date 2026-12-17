import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import * as M from './models.js';

await mongoose.connect(process.env.MONGO_URI);
await mongoose.connection.dropDatabase(); // wipes this database
await Promise.all(Object.values(mongoose.models).map(m => m.init()));
for (const [name, email, pass, role] of [['Demo Admin', 'admin@hims.demo', 'Admin@123', 'Admin'], ['Demo Reception', 'reception@hims.demo', 'Reception@123', 'Reception'],['Parth', 'parth123@gmail.com', 'Parth@123', 'Admin']])
  await M.User.create({ name, email, role, passwordHash: await bcrypt.hash(pass, 10) });
await M.Doctor.create([
  { name: 'Dr. Demo Sharma', department: 'Cardiology', speciality: 'Cardiologist', availability: 'Mon-Fri 10-2' },
  { name: 'Dr. Demo Khan', department: 'Orthopaedics', speciality: 'Joint surgeon', availability: 'Mon-Sat 11-4' },
  { name: 'Dr. Demo Iyer', department: 'General Medicine', speciality: 'Physician', availability: 'Daily 9-1' }]);
await M.Bed.create([['General', 'G-01'], ['General', 'G-02'], ['General', 'G-03', 'Maintenance'], ['ICU', 'I-01'], ['ICU', 'I-02'], ['ICU', 'I-03', 'Maintenance']]
  .map(([wardName, bedNumber, status]) => ({ wardName, bedNumber, type: wardName, status })));
const year = new Date().getFullYear();
await M.Patient.create([['Test Patient One', 34, 'Male'], ['Test Patient Two', 52, 'Female']]
  .map(([fullName, age, gender], i) => ({ UHID: `UHID-${year}-000${i + 1}`, fullName, age, gender, phone: `900000000${i}`, address: 'Demo address' })));
await M.Counter.create({ _id: `uhid-${year}`, seq: 2 });
console.log('Seeded demo data');
await mongoose.disconnect();
