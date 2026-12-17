import { Router } from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import * as M from './models.js';

const r = Router();
const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
const found = async q => (await q) || fail(404, 'Record not found');
const pick = (body = {}, keys) => Object.fromEntries(keys.split(' ').filter(k => body[k] !== undefined && body[k] !== '').map(k => [k, body[k]]));
const round = n => Math.round((n + Number.EPSILON) * 100) / 100;

r.post('/auth/login', async (req, res) => {
  const { email, password } = req.body || {};
  const u = await M.User.findOne({ email: String(email).toLowerCase(), active: true });
  if (!u || !(await bcrypt.compare(String(password), u.passwordHash))) fail(401, 'Invalid email or password');
  const user = { id: u.id, name: u.name, role: u.role };
  res.json({ user, token: jwt.sign({ id: u.id }, process.env.JWT_SECRET, { expiresIn: '8h' }) });
});

r.use(async (req, _res, next) => {
  try {
    const { id } = jwt.verify((req.headers.authorization || '').replace('Bearer ', ''), process.env.JWT_SECRET);
    req.user = await M.User.findOne({ _id: id, active: true });
  } catch { req.user = null; }
  if (!req.user) fail(401, 'Please log in again');
  next();
});
const role = (...roles) => (req, _res, next) => roles.includes(req.user.role) ? next() : fail(403, 'You do not have permission');
const staff = role('Admin', 'Reception');
const admin = role('Admin');
const full = q => q.populate('patientId doctorId bedId').sort('-createdAt');

r.get('/dashboard', staff, async (_req, res) => {
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const [patients, todays, occupied, available, active, dues, appts, adms] = await Promise.all([
    M.Patient.countDocuments(), M.Appointment.countDocuments({ date: today, active: true }),
    M.Bed.countDocuments({ status: 'Occupied' }), M.Bed.countDocuments({ status: 'Available' }),
    M.Admission.countDocuments({ status: 'Admitted' }),
    M.Bill.aggregate([{ $group: { _id: null, sum: { $sum: '$balance' } } }]),
    full(M.Appointment.find()).limit(20), full(M.Admission.find()).limit(20)]);
  const row = type => x => ({ _id: x._id, type, patient: x.patientId?.fullName, doctor: x.doctorId?.name, status: x.status, createdAt: x.createdAt });
  res.json({ cards: { 'Total patients': patients, "Today's appointments": todays, 'Occupied beds': occupied,
      'Available beds': available, 'Active admissions': active, 'Pending dues (₹)': round(dues[0]?.sum || 0) },
    recent: [...appts.map(row('Appointment')), ...adms.map(row('Admission'))].sort((a, b) => b.createdAt - a.createdAt) });
});

const PATIENT = 'fullName age gender phone address emergencyContact';
r.get('/patients', staff, async (_req, res) => res.json(await M.Patient.find().sort('-createdAt')));
r.post('/patients', staff, async (req, res) => {
  const data = pick(req.body, PATIENT);
  await new M.Patient(data).validate();
  const year = new Date().getFullYear();
  const c = await M.Counter.findByIdAndUpdate(`uhid-${year}`, { $inc: { seq: 1 } }, { new: true, upsert: true });
  res.status(201).json(await M.Patient.create({ ...data, UHID: `UHID-${year}-${String(c.seq).padStart(4, '0')}` }));
});
r.put('/patients/:id', staff, async (req, res) =>
  res.json(await found(M.Patient.findByIdAndUpdate(req.params.id, pick(req.body, PATIENT), { new: true, runValidators: true }))));
r.get('/patients/:id', staff, async (req, res) => {
  const patient = await found(M.Patient.findById(req.params.id));
  const q = { patientId: patient._id };
  const [appointments, consultations, admissions, bills, discharges] = await Promise.all(
    [M.Appointment, M.Consultation, M.Admission, M.Bill, M.Discharge].map(m => full(m.find(q))));
  res.json({ patient, appointments, consultations, admissions, bills, discharges });
});

r.get('/doctors', staff, async (_req, res) => res.json(await M.Doctor.find().sort('name')));
r.post('/doctors', admin, async (req, res) => res.status(201).json(await M.Doctor.create(pick(req.body, 'name department speciality availability'))));

r.get('/appointments', staff, async (_req, res) => res.json(await full(M.Appointment.find())));
r.post('/appointments', staff, async (req, res) => {
  const data = pick(req.body, 'patientId doctorId date timeSlot reason');
  await found(M.Patient.findById(data.patientId));
  const doctor = await found(M.Doctor.findById(data.doctorId));
  if (await M.Appointment.exists({ doctorId: doctor._id, date: data.date, timeSlot: data.timeSlot, active: true }))
    fail(409, 'This doctor already has an appointment in that slot');
  res.status(201).json(await M.Appointment.create({ ...data, department: doctor.department }));
});
r.patch('/appointments/:id/status', staff, async (req, res) => {
  const { status } = req.body;
  const a = await found(M.Appointment.findById(req.params.id));
  if (['Completed', 'Cancelled'].includes(a.status)) fail(400, `A ${a.status} appointment cannot be changed`);
  if (status === 'Completed') fail(400, 'Save a consultation to complete the visit');
  a.status = status; a.active = status !== 'Cancelled';
  res.json(await a.save());
});
r.post('/appointments/:id/consultation', staff, async (req, res) => {
  const a = await found(M.Appointment.findById(req.params.id));
  if (['Completed', 'Cancelled'].includes(a.status)) fail(400, `Appointment is already ${a.status}`);
  const c = await M.Consultation.create({ ...pick(req.body, 'symptoms diagnosis notes advice prescription'),
    appointmentId: a._id, patientId: a.patientId, doctorId: a.doctorId });
  a.status = 'Completed'; await a.save();
  res.status(201).json(c);
});

r.get('/beds', staff, async (_req, res) => res.json(await M.Bed.find().sort('wardName bedNumber')));
r.post('/beds', admin, async (req, res) => res.status(201).json(await M.Bed.create(pick(req.body, 'wardName bedNumber type'))));
r.patch('/beds/:id', staff, async (req, res) => {
  const { status } = req.body;
  if (!['Available', 'Cleaning', 'Maintenance'].includes(status)) fail(400, 'Beds become Occupied only through admission');
  const bed = await M.Bed.findOneAndUpdate({ _id: req.params.id, status: { $ne: 'Occupied' } }, { status }, { new: true });
  res.json(bed || fail(409, 'Bed is occupied or does not exist'));
});

r.get('/admissions', staff, async (_req, res) => res.json(await full(M.Admission.find())));
r.post('/admissions', staff, async (req, res) => {
  const data = pick(req.body, 'patientId doctorId bedId reason');
  await found(M.Patient.findById(data.patientId));
  const doctor = await found(M.Doctor.findById(data.doctorId));
  if (!data.bedId) fail(400, 'Select a bed');
  const bed = await M.Bed.findOneAndUpdate({ _id: data.bedId, status: 'Available' }, { status: 'Occupied' });
  if (!bed) fail(409, 'Bed is not available');
  try {
    res.status(201).json(await M.Admission.create({ ...data, department: doctor.department }));
  } catch (e) {
    await M.Bed.updateOne({ _id: bed._id }, { status: 'Available' });
    throw e;
  }
});

function recalc(b) {
  b.items.forEach(i => { i.total = round(i.quantity * i.unitPrice); });
  b.subtotal = round(b.items.reduce((s, i) => s + i.total, 0));
  if (b.discount > b.subtotal) fail(400, 'Discount cannot exceed subtotal');
  b.tax = round((b.subtotal - b.discount) * b.taxRate / 100);
  b.grandTotal = round(b.subtotal - b.discount + b.tax);
  b.balance = round(b.grandTotal - b.amountPaid);
  b.paymentStatus = b.balance <= 0 ? 'Paid' : b.amountPaid > 0 ? 'Partially Paid' : 'Unpaid';
}
r.get('/bills', staff, async (_req, res) => res.json(await full(M.Bill.find())));
r.post('/bills', staff, async (req, res) => {
  const data = pick(req.body, 'patientId admissionId items discount taxRate');
  if (!data.items?.length) fail(400, 'Add at least one item');
  await found(M.Patient.findById(data.patientId));
  if (data.admissionId) await found(M.Admission.findOne({ _id: data.admissionId, patientId: data.patientId }));
  const bill = new M.Bill(data);
  await bill.validate(); recalc(bill);
  res.status(201).json(await bill.save());
});
r.post('/bills/:id/items', staff, async (req, res) => {
  const bill = await found(M.Bill.findById(req.params.id));
  if (bill.admissionId && await M.Discharge.exists({ admissionId: bill.admissionId })) fail(400, 'Patient is already discharged');
  bill.items.push(pick(req.body, 'description category quantity unitPrice'));
  await bill.validate(); recalc(bill); bill.increment();
  res.json(await bill.save());
});
r.get('/bills/:id/payments', staff, async (req, res) => res.json(await M.Payment.find({ billId: req.params.id }).sort('-paidAt')));
r.post('/bills/:id/payments', staff, async (req, res) => {
  const bill = await found(M.Bill.findById(req.params.id));
  const amount = round(Number(req.body.amount));
  if (!(amount > 0) || amount > bill.balance) fail(400, `Amount must be between 0.01 and ${bill.balance}`);
  const payment = new M.Payment({ ...pick(req.body, 'mode reference'), amount, billId: bill._id });
  await payment.validate();
  bill.amountPaid = round(bill.amountPaid + amount);
  recalc(bill); bill.increment(); await bill.save();
  await payment.save();
  res.status(201).json(bill);
});

r.get('/discharges', staff, async (_req, res) => res.json(await full(M.Discharge.find())));
r.post('/discharges', staff, async (req, res) => {
  const { adminOverride, overrideReason = '' } = req.body;
  const adm = await found(M.Admission.findById(req.body.admissionId));
  if (adm.status !== 'Admitted') fail(400, 'Patient is already discharged');
  const bill = await M.Bill.findOne({ admissionId: adm._id });
  const override = adminOverride === true;
  if (override && req.user.role !== 'Admin') fail(403, 'Only an Admin can override');
  if (override && !overrideReason.trim()) fail(400, 'Override reason is required');
  if (!override && !bill) fail(400, 'Generate the admission bill before discharge');
  if (!override && bill.balance > 0) fail(400, `Pending dues of ₹${bill.balance}. Settle the bill before discharge.`);
  const doc = new M.Discharge({ ...pick(req.body, 'finalDiagnosis summary advice followUp'), admissionId: adm._id,
    patientId: adm.patientId, adminOverride: override,
    ...(override && { overrideReason: overrideReason.trim(), overriddenBy: req.user._id }) });
  await doc.save();
  adm.status = 'Discharged'; await adm.save();
  await M.Bed.updateOne({ _id: adm.bedId }, { status: 'Available' });
  res.status(201).json(doc);
});
export default r;
