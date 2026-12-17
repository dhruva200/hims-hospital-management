import { useState } from 'react';
import { NavLink, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { Activity, BedDouble, CalendarDays, LayoutDashboard, LogOut, Receipt, UserCheck, Users } from 'lucide-react';
import { api, errText, Form, Toast, toast } from './ui.jsx';
import { Appointments, Billing, Dashboard, Discharge, Ipd, PatientProfile, Patients } from './pages.jsx';

const nav = [['/', 'Dashboard', LayoutDashboard], ['/patients', 'Patients', Users], ['/appointments', 'Appointments', CalendarDays],
  ['/ipd', 'Admissions & beds', BedDouble], ['/billing', 'Billing', Receipt], ['/discharge', 'Discharge', UserCheck]];

function Login({ onLogin }) {
  const go = useNavigate();
  const login = async v => {
    try {
      const { data } = await api.post('/auth/login', v);
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      onLogin(data.user); go('/');
      return true;
    } catch (e) { toast(errText(e), false); return false; }
  };
  return (
    <div className="mx-auto max-w-lg p-4 pt-16">
      <h1 className="mb-4 flex items-center gap-2 text-2xl font-bold text-teal-800"><Activity /> Hospital Information System</h1>
      <Form title="Log in" button="Log in" onSubmit={login} fields={[['email', 'Email', 'email'], ['password', 'Password', 'password']]} />
      <div className="flex gap-2">
        {[['Admin', 'admin@hims.demo', 'Admin@123'], ['Receptionist', 'reception@hims.demo', 'Reception@123']].map(([n, email, password]) =>
          <button key={n} className="btn" onClick={() => login({ email, password })}>Demo {n}</button>)}
      </div>
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('user') || 'null'));
  if (!user) return <><Login onLogin={setUser} /><Toast /></>;
  return (
    <div className="min-h-screen md:flex">
      <aside className="bg-teal-900 p-3 text-white md:w-56">
        <p className="mb-3 font-bold">HIMS<span className="block text-xs font-normal">{user.name} ({user.role})</span></p>
        <nav className="flex flex-wrap gap-1 md:flex-col">
          {nav.map(([to, text, Icon]) => <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `flex items-center gap-2 rounded px-3 py-2 text-sm ${isActive ? 'bg-teal-700' : ''}`}><Icon size={16} />{text}</NavLink>)}
          <button className="flex items-center gap-2 px-3 py-2 text-sm" onClick={() => { localStorage.clear(); setUser(null); }}><LogOut size={16} />Log out</button>
        </nav>
      </aside>
      <main className="min-w-0 flex-1 p-4">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/patients" element={<Patients />} />
          <Route path="/patients/:id" element={<PatientProfile />} />
          <Route path="/appointments" element={<Appointments />} />
          <Route path="/ipd" element={<Ipd user={user} />} />
          <Route path="/billing" element={<Billing />} />
          <Route path="/discharge" element={<Discharge user={user} />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </main>
      <Toast />
    </div>
  );
}
