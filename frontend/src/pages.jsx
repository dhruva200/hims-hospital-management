import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, Badge, errText, Form, Loading, send, Table, toast, useData } from './ui.jsx';

const name = r => r.patientId?.fullName;
const day = d => new Date(d).toLocaleDateString('en-IN');
const opts = (list, text) => (list || []).map(x => [x._id, text(x)]);
const patientOpts = l => opts(l, p => `${p.fullName} (${p.UHID})`);
const doctorOpts = l => opts(l, d => `${d.name}, ${d.department}`);

export function Dashboard() {
  const [d] = useData('/dashboard');
  if (!d) return <Loading />;
  return <>
    <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
      {Object.entries(d.cards).map(([k, v]) => <div key={k} className="card"><p className="text-sm text-slate-500">{k}</p><p className="text-2xl font-bold">{v}</p></div>)}
    </div>
    <Table rows={d.recent} cols={[['Type', r => r.type], ['Patient', r => r.patient], ['Doctor', r => r.doctor], ['Status', r => <Badge s={r.status} />], ['Created', r => day(r.createdAt)]]} />
  </>;
}

export function Patients() {
  const [rows, load] = useData('/patients');
  const [edit, setEdit] = useState(null);
  return <>
    <Form key={edit?._id || 'new'} title={edit ? `Update ${edit.UHID}` : 'Register patient'} initial={edit || {}}
      onSubmit={v => send(edit ? 'put' : 'post', edit ? `/patients/${edit._id}` : '/patients', v, () => { setEdit(null); load(); })}
      fields={[['fullName', 'Full name'], ['age', 'Age', 'number'], ['gender', 'Gender', ['Male', 'Female', 'Other']], ['phone', 'Phone (10 digits)'], ['address', 'Address', 'text', true], ['emergencyContact', 'Emergency contact', 'text', true]]} />
    {edit && <button className="link mb-3" onClick={() => setEdit(null)}>Cancel editing</button>}
    <Table rows={rows} cols={[['UHID', r => r.UHID], ['Name', r => <Link className="link" to={`/patients/${r._id}`}>{r.fullName}</Link>], ['Age', r => r.age], ['Phone', r => r.phone], ['', r => <button className="link" onClick={() => setEdit(r)}>Edit</button>]]} />
  </>;
}

export function PatientProfile() {
  const [d] = useData(`/patients/${useParams().id}`);
  if (!d) return <Loading />;
  const p = d.patient;
  const sections = [
    ['Appointments', d.appointments, a => `${a.date} ${a.timeSlot}, ${a.doctorId?.name}: ${a.status}`],
    ['Consultations', d.consultations, c => `${day(c.createdAt)}: ${c.diagnosis}. ${c.prescription.map(x => [x.medicine, x.dosage, x.duration].filter(Boolean).join(' ')).join('; ')}`],
    ['Admissions', d.admissions, a => `${day(a.admissionAt)}, bed ${a.bedId?.bedNumber}: ${a.status}`],
    ['Bills', d.bills, b => `Total ₹${b.grandTotal}, balance ₹${b.balance}: ${b.paymentStatus}`],
    ['Discharges', d.discharges, x => `${day(x.dischargeAt)}: ${x.finalDiagnosis}. ${x.summary}`]];
  return <>
    <div className="card mb-4"><h1 className="text-xl font-bold">{p.fullName}</h1><p>{p.UHID}, {p.age} years, {p.gender}, {p.phone}</p><p>{p.address}</p></div>
    {sections.map(([title, list, line]) => <div key={title} className="card mb-3"><h2 className="font-semibold">{title}</h2>{list.length ? list.map(x => <p key={x._id} className="text-sm">{line(x)}</p>) : <p className="text-sm text-slate-500">None yet.</p>}</div>)}
  </>;
}

export function Appointments() {
  const [rows, load] = useData('/appointments');
  const [patients] = useData('/patients');
  const [doctors] = useData('/doctors');
  const [visit, setVisit] = useState(null);
  const slots = ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '14:00', '14:30', '15:00', '15:30'];
  const consult = v => {
    const prescription = (v.rx || '').split('\n').filter(l => l.trim()).map(l => { const [medicine, dosage, duration] = l.split('|').map(s => s.trim()); return { medicine, dosage, duration }; });
    return send('post', `/appointments/${visit._id}/consultation`, { ...v, prescription }, () => { setVisit(null); load(); });
  };
  const actions = r => ['Completed', 'Cancelled'].includes(r.status) ? null : <div className="flex gap-2">
    <select className="!w-32" value={r.status} onChange={e => send('patch', `/appointments/${r._id}/status`, { status: e.target.value }, load)}>{['Booked', 'Confirmed', 'Checked-in', 'Cancelled'].map(s => <option key={s}>{s}</option>)}</select>
    <button className="link" onClick={() => { setVisit(r); window.scrollTo(0, 0); }}>Consult</button>
  </div>;
  return <>
    {visit && <><Form key={visit._id} title={`Consultation: ${name(visit)}`} button="Save and complete visit" onSubmit={consult}
      fields={[['symptoms', 'Symptoms', 'area', true], ['diagnosis', 'Diagnosis', 'area'], ['notes', 'Notes', 'area', true], ['advice', 'Advice', 'area', true], ['rx', 'Prescription, one per line: medicine | dosage | duration', 'area', true]]} />
      <button className="link mb-3" onClick={() => setVisit(null)}>Close consultation</button></>}
    <Form title="Book appointment" button="Book" onSubmit={v => send('post', '/appointments', v, load)}
      fields={[['patientId', 'Patient', patientOpts(patients)], ['doctorId', 'Doctor', doctorOpts(doctors)], ['date', 'Date', 'date'], ['timeSlot', 'Time slot', slots], ['reason', 'Reason', 'text', true]]} />
    <Table rows={rows} cols={[['Patient', name], ['Doctor', r => r.doctorId?.name], ['When', r => `${r.date} ${r.timeSlot}`], ['Status', r => <Badge s={r.status} />], ['Actions', actions]]} />
  </>;
}

export function Ipd({ user }) {
  const [beds, loadBeds] = useData('/beds');
  const [adms, loadAdms] = useData('/admissions');
  const [patients] = useData('/patients');
  const [doctors] = useData('/doctors');
  const free = (beds || []).filter(b => b.status === 'Available');
  return <>
    <Form title="Admit patient" button="Admit" onSubmit={v => send('post', '/admissions', v, () => { loadBeds(); loadAdms(); })}
      fields={[['patientId', 'Patient', patientOpts(patients)], ['doctorId', 'Doctor', doctorOpts(doctors)], ['bedId', 'Available bed', opts(free, b => `${b.wardName} ${b.bedNumber}`)], ['reason', 'Reason']]} />
    <h2 className="mb-2 font-semibold">Current inpatients</h2>
    <Table rows={adms?.filter(a => a.status === 'Admitted')} cols={[['Patient', name], ['Doctor', r => r.doctorId?.name], ['Bed', r => r.bedId?.bedNumber], ['Since', r => day(r.admissionAt)], ['Status', r => <Badge s={r.status} />]]} />
    <h2 className="mb-2 font-semibold">Beds</h2>
    {user.role === 'Admin' && <Form title="Add bed" onSubmit={v => send('post', '/beds', v, loadBeds)} fields={[['wardName', 'Ward'], ['bedNumber', 'Bed number'], ['type', 'Type']]} />}
    <Table rows={beds} cols={[['Ward', b => b.wardName], ['Bed', b => b.bedNumber], ['Status', b => <Badge s={b.status} />],
      ['Change', b => b.status !== 'Occupied' && <select className="!w-36" value={b.status} onChange={e => send('patch', `/beds/${b._id}`, { status: e.target.value }, loadBeds)}>{['Available', 'Cleaning', 'Maintenance'].map(s => <option key={s}>{s}</option>)}</select>]]} />
  </>;
}

const itemFields = [['description', 'Description'], ['category', 'Category', ['Room/Bed', 'Consultation', 'Lab', 'Pharmacy', 'Procedure', 'Other']], ['quantity', 'Quantity', 'number'], ['unitPrice', 'Unit price (₹)', 'number']];

export function Billing() {
  const [bills, load] = useData('/bills');
  const [patients] = useData('/patients');
  const [adms] = useData('/admissions');
  const [items, setItems] = useState([]);
  const [id, setId] = useState('');
  const bill = bills?.find(b => b._id === id);
  const addDraft = v => { setItems([...items, v]); return true; };
  const create = async v => {
    if (!items.length) { toast('Add at least one item first', false); return false; }
    const admission = adms?.find(a => a._id === v.admissionId);
    const patientId = admission?.patientId._id || v.patientId;
    if (!patientId) { toast('Select a patient or admission', false); return false; }
    return send('post', '/bills', { ...v, patientId, items }, () => { setItems([]); load(); });
  };
  return <>
    <Form title="1. Add items to the new bill" button="Add item" onSubmit={addDraft} fields={itemFields} />
    {items.map((i, n) => <p key={n} className="text-sm">{i.description}: {i.quantity} × ₹{i.unitPrice} <button className="link" onClick={() => setItems(items.filter((_, x) => x !== n))}>Remove</button></p>)}
    <Form title="2. Create bill" button="Create bill" onSubmit={create}
      fields={[['admissionId', 'Admission (for inpatients)', opts(adms?.filter(a => a.status === 'Admitted'), a => `${name(a)}, bed ${a.bedId?.bedNumber}`), true], ['patientId', 'Patient (outpatients)', patientOpts(patients), true], ['discount', 'Discount (₹)', 'number', true], ['taxRate', 'Tax (%)', 'number', true]]} />
    <Table rows={bills} cols={[['Patient', name], ['Total', r => `₹${r.grandTotal}`], ['Paid', r => `₹${r.amountPaid}`], ['Balance', r => `₹${r.balance}`], ['Status', r => <Badge s={r.paymentStatus} />], ['', r => <button className="link" onClick={() => setId(r._id)}>Open</button>]]} />
    {bill && <>
      <div className="card mb-4 text-sm">
        <h2 className="font-semibold">Bill for {name(bill)}</h2>
        {bill.items.map(i => <p key={i._id}>{i.category}: {i.description}, {i.quantity} × ₹{i.unitPrice} = ₹{i.total}</p>)}
        <p className="mt-2 font-bold">Subtotal ₹{bill.subtotal}, discount ₹{bill.discount}, tax ₹{bill.tax}, total ₹{bill.grandTotal}. Outstanding ₹{bill.balance}</p>
      </div>
      <Form title="Record payment" button="Record payment" onSubmit={v => send('post', `/bills/${id}/payments`, v, load)}
        fields={[['amount', 'Amount (₹)', 'number'], ['mode', 'Mode', ['Cash', 'Card', 'UPI', 'Bank Transfer']], ['reference', 'Reference', 'text', true]]} />
      <Form title="Add another charge to this bill" button="Add charge" onSubmit={v => send('post', `/bills/${id}/items`, v, load)} fields={itemFields} />
    </>}
  </>;
}

export function Discharge({ user }) {
  const [adms, loadAdms] = useData('/admissions');
  const [bills] = useData('/bills');
  const [id, setId] = useState('');
  const [error, setError] = useState('');
  const [override, setOverride] = useState(false);
  const [reason, setReason] = useState('');
  const bill = bills?.find(b => b.admissionId === id);
  const submit = async v => {
    setError('');
    try {
      await api.post('/discharges', { ...v, admissionId: id, adminOverride: override, overrideReason: reason });
      toast('Patient discharged and bed released'); setId(''); setOverride(false); setReason(''); loadAdms();
      return true;
    } catch (e) { setError(errText(e)); toast(errText(e), false); return false; }
  };
  if (!adms || !bills) return <Loading />;
  return <>
    <div className="card mb-4">
      <label className="text-sm">Inpatient
        <select value={id} onChange={e => { setId(e.target.value); setError(''); setOverride(false); }}>
          <option value="">Select</option>{adms.filter(a => a.status === 'Admitted').map(a => <option key={a._id} value={a._id}>{name(a)}, bed {a.bedId?.bedNumber}</option>)}
        </select>
      </label>
      {id && <p className="mt-2 font-semibold">{bill ? `Final bill ₹${bill.grandTotal}, paid ₹${bill.amountPaid}, outstanding ₹${bill.balance}` : 'No bill yet. Create one in Billing.'}</p>}
      {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
    </div>
    {id && <Form key={id} title="Discharge summary" button="Finalise discharge" onSubmit={submit}
      fields={[['finalDiagnosis', 'Final diagnosis'], ['summary', 'Summary', 'area'], ['advice', 'Advice', 'area', true], ['followUp', 'Follow-up', 'text', true]]}>
      {user.role === 'Admin' && <div className="text-sm sm:col-span-2">
        <label className="flex items-center gap-2"><input type="checkbox" className="!w-auto" checked={override} onChange={e => setOverride(e.target.checked)} />Admin override for pending dues</label>
        {override && <input placeholder="Override reason" required value={reason} onChange={e => setReason(e.target.value)} />}
      </div>}
    </Form>}
    <h2 className="mb-2 font-semibold">Admission history</h2>
    <Table rows={adms} cols={[['Patient', name], ['Bed', r => r.bedId?.bedNumber], ['Status', r => <Badge s={r.status} />]]} />
  </>;
}
