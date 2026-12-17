import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';

export const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api' });
api.interceptors.request.use(c => { const t = localStorage.getItem('token'); if (t) c.headers.Authorization = `Bearer ${t}`; return c; });
api.interceptors.response.use(r => r, e => {
  if (e.response?.status === 401 && !e.config.url.includes('login')) { localStorage.clear(); location.href = '/'; }
  return Promise.reject(e);
});
export const toast = (text, ok = true) => window.dispatchEvent(new CustomEvent('toast', { detail: { text, ok } }));
export const errText = e => e.response?.data?.message || 'Cannot reach the server';

export function Toast() {
  const [t, set] = useState(null);
  useEffect(() => {
    let timer;
    const on = e => { set(e.detail); clearTimeout(timer); timer = setTimeout(() => set(null), 4000); };
    window.addEventListener('toast', on);
    return () => window.removeEventListener('toast', on);
  }, []);
  return t && <div role="status" className={`fixed bottom-4 right-4 z-10 max-w-sm rounded px-4 py-3 text-sm text-white shadow-lg ${t.ok ? 'bg-emerald-700' : 'bg-red-700'}`}>{t.text}</div>;
}

export async function send(method, url, body, done) {
  try { await api[method](url, body); toast('Saved'); done?.(); return true; }
  catch (e) { toast(errText(e), false); return false; }
}

export function useData(url) {
  const [data, setData] = useState(null);
  const load = useCallback(() => api.get(url).then(r => setData(r.data)).catch(e => toast(errText(e), false)), [url]);
  useEffect(() => { setData(null); load(); }, [load]);
  return [data, load];
}
export const Loading = () => <p className="p-6 text-slate-500">Loading…</p>;

const colors = { Available: 'green', Paid: 'green', Completed: 'green', Discharged: 'green', Occupied: 'red', Unpaid: 'red', Cancelled: 'red' };
const tones = { green: 'bg-emerald-100 text-emerald-800', red: 'bg-red-100 text-red-800', amber: 'bg-amber-100 text-amber-800' };
export const Badge = ({ s }) => <span className={`whitespace-nowrap rounded-full px-2 py-1 text-xs ${tones[colors[s] || 'amber']}`}>{s}</span>;

// fields: [name, label, type or options array, optional?]
export function Form({ title, fields, initial = {}, onSubmit, button = 'Save', children }) {
  const [v, setV] = useState(initial);
  const [busy, setBusy] = useState(false);
  const submit = async e => {
    e.preventDefault(); setBusy(true);
    if (await onSubmit(v)) setV(initial);
    setBusy(false);
  };
  return (
    <form onSubmit={submit} className="card mb-4 grid gap-3 sm:grid-cols-2">
      <h2 className="font-semibold sm:col-span-2">{title}</h2>
      {fields.map(([n, label, type = 'text', optional]) => {
        const p = { value: v[n] ?? '', required: !optional, onChange: e => setV({ ...v, [n]: e.target.value }) };
        return (
          <label key={n} className="text-sm">{label}
            {Array.isArray(type)
              ? <select {...p}><option value="">Select</option>{type.map(o => { const [val, text] = [].concat(o); return <option key={val} value={val}>{text || val}</option>; })}</select>
              : type === 'area' ? <textarea {...p} /> : <input type={type} min={type === 'number' ? 0 : undefined} step="any" {...p} />}
          </label>
        );
      })}
      {children}
      <div className="sm:col-span-2"><button className="btn" disabled={busy}>{busy ? 'Saving…' : button}</button></div>
    </form>
  );
}

export function Table({ cols, rows }) {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  if (!rows) return <Loading />;
  const of = r => r.status || r.paymentStatus;
  const statuses = [...new Set(rows.map(of).filter(Boolean))];
  const shown = rows.filter(r => (!status || of(r) === status) && JSON.stringify(r).toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="card mb-4">
      <div className="mb-3 flex gap-2">
        <input placeholder="Search" value={q} onChange={e => setQ(e.target.value)} />
        {statuses.length > 0 && <select className="!w-44" value={status} onChange={e => setStatus(e.target.value)}><option value="">All statuses</option>{statuses.map(s => <option key={s}>{s}</option>)}</select>}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead><tr>{cols.map(([h]) => <th key={h} className="p-2">{h}</th>)}</tr></thead>
          <tbody>{shown.map(r => <tr key={r._id} className="border-t">{cols.map(([h, f]) => <td key={h} className="p-2">{f(r)}</td>)}</tr>)}</tbody>
        </table>
        {!shown.length && <p className="p-3 text-slate-500">No records found.</p>}
      </div>
    </div>
  );
}
