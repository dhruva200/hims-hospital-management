import mongoose from 'mongoose';
mongoose.set('strictPopulate', false);
const { Schema, model } = mongoose;
const ref = (r, required = true) => ({ type: Schema.Types.ObjectId, ref: r, required });
const str = { type: String, trim: true };
const req = { ...str, required: true };
const money = { type: Number, default: 0, min: 0 };
const make = (name, def, opts = {}) => model(name, new Schema(def, { timestamps: true, ...opts }));

export const Counter = model('Counter', new Schema({ _id: String, seq: Number }));
export const User = make('User', { name: req, email: { ...req, unique: true, lowercase: true },
  passwordHash: { type: String, required: true }, role: { type: String, enum: ['Admin', 'Reception'], required: true },
  active: { type: Boolean, default: true } });
export const Patient = make('Patient', { UHID: { type: String, unique: true, immutable: true }, fullName: req,
  age: { type: Number, required: true, min: 0, max: 130 }, gender: { ...req, enum: ['Male', 'Female', 'Other'] },
  phone: { ...req, match: [/^\d{10}$/, 'Phone must be 10 digits'] }, address: str, emergencyContact: str });
export const Doctor = make('Doctor', { name: req, department: req, speciality: str, availability: str });

const appt = new Schema({ patientId: ref('Patient'), doctorId: ref('Doctor'), department: str,
  date: { ...req, match: /^\d{4}-\d{2}-\d{2}$/ }, timeSlot: req, reason: str, active: { type: Boolean, default: true },
  status: { type: String, enum: ['Booked', 'Confirmed', 'Checked-in', 'Completed', 'Cancelled'], default: 'Booked' } }, { timestamps: true });
appt.index({ doctorId: 1, date: 1, timeSlot: 1 }, { unique: true, partialFilterExpression: { active: true } });
export const Appointment = model('Appointment', appt);

export const Consultation = make('Consultation', { appointmentId: { ...ref('Appointment'), unique: true },
  patientId: ref('Patient'), doctorId: ref('Doctor'), symptoms: str, diagnosis: req, notes: str, advice: str,
  prescription: [{ medicine: req, dosage: str, duration: str }] });
export const Bed = make('Bed', { wardName: req, bedNumber: { ...req, unique: true }, type: req,
  status: { type: String, enum: ['Available', 'Occupied', 'Cleaning', 'Maintenance'], default: 'Available' } });

const adm = new Schema({ patientId: ref('Patient'), doctorId: ref('Doctor'), department: str, bedId: ref('Bed'),
  reason: req, admissionAt: { type: Date, default: Date.now },
  status: { type: String, enum: ['Admitted', 'Discharged'], default: 'Admitted' } }, { timestamps: true });
adm.index({ patientId: 1 }, { unique: true, partialFilterExpression: { status: 'Admitted' } });
export const Admission = model('Admission', adm);

export const Bill = make('Bill', { patientId: ref('Patient'),
  admissionId: { ...ref('Admission', false), unique: true, sparse: true },
  items: [{ description: req, category: req, quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 }, total: money }],
  subtotal: money, discount: money, taxRate: { ...money, max: 100 }, tax: money, grandTotal: money,
  amountPaid: money, balance: money,
  paymentStatus: { type: String, enum: ['Unpaid', 'Partially Paid', 'Paid'], default: 'Unpaid' } },
  { optimisticConcurrency: true });
export const Payment = make('Payment', { billId: ref('Bill'), amount: { type: Number, required: true, min: 0.01 },
  mode: { ...req, enum: ['Cash', 'Card', 'UPI', 'Bank Transfer'] }, paidAt: { type: Date, default: Date.now }, reference: str });
export const Discharge = make('Discharge', { admissionId: { ...ref('Admission'), unique: true }, patientId: ref('Patient'),
  dischargeAt: { type: Date, default: Date.now }, finalDiagnosis: req, summary: req, advice: str, followUp: str,
  adminOverride: { type: Boolean, default: false }, overrideReason: str, overriddenBy: ref('User', false) });
