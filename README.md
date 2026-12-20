# 🏥 Hospital Information Management System (HIMS)

A full-stack web app that runs the day-to-day workflow of a hospital front desk: patient registration, appointments, consultations, bed management, admissions, billing and discharge, with role-based access for Admin and Reception staff.

**🔗 Live demo:** https://hims-hospital-management-murex.vercel.app/
**📦 Repository:** https://github.com/dhruva200/hims-hospital-management
**⚙️ API health check:** https://hims-hospital-management-4bkd.onrender.com/api/health

> **Note:** the backend runs on Render's free tier, so the first request after a period of inactivity can take 30–50 seconds while it wakes up.

---

## 🔑 Demo access

This is a staff-only system, so there is **no public sign-up**. On the login page, click **Demo Admin** or **Demo Receptionist**, or use:

| Role | Email | Password |
|---|---|---|
| Admin | `admin@hims.demo` | `Admin@123` |
| Receptionist | `reception@hims.demo` | `Reception@123` |

---

## ✨ Features

- **Dashboard:** summary counts and recent activity at a glance
- **Patients:** register, search, edit, and view a full history profile
- **Appointments:** book with doctors, with slot-clash detection (409 on a double booking); update status or cancel
- **Consultations:** record a consultation and complete the visit
- **Beds and admissions (IPD):** admit patients to beds, block already-occupied beds, and mark beds Available, Cleaning or Maintenance
- **Billing:** generate bills, add charge items and record payments with automatic balance tracking
- **Discharge:** blocked while dues are pending; an Admin can override with a mandatory written reason, which is stored on the record
- **Authentication and roles:** JWT login with Admin and Reception permissions

### Roles

| Action | Admin | Receptionist |
|---|:---:|:---:|
| Patients, appointments, admissions, billing, discharge | ✅ | ✅ |
| Add doctors and beds | ✅ | ❌ |
| Discharge with unpaid dues (override) | ✅ | ❌ |

---

## 🛠️ Tech stack

| Layer | Technology |
|---|---|
| Frontend | React (Vite), Tailwind CSS, React Router, Axios, Lucide icons |
| Backend | Node.js, Express 5, JWT, bcryptjs |
| Database | MongoDB with Mongoose |
| Hosting | Vercel (frontend), Render (backend), MongoDB Atlas (database) |

---

## 📁 Project structure

```
hims/
├── backend/
│   ├── server.js        # Express app setup, CORS, routes
│   ├── routes.js        # All API routes and role checks
│   ├── models.js        # Mongoose models
│   ├── seed.js          # Demo data (users, doctors, beds)
│   └── .env.example
└── frontend/
    ├── src/
    │   ├── App.jsx      # Layout, login and routing
    │   ├── pages.jsx    # Dashboard, Patients, Appointments, IPD, Billing, Discharge
    │   └── ui.jsx       # Shared UI helpers and API client
    ├── vercel.json      # SPA routing
    └── .env.example
```

---

## 🚀 Run it locally

**Requirements:** Node.js 18.19 or newer, and MongoDB (local or Atlas).

**1. Backend**
```bash
cd backend
cp .env.example .env      # then edit the values
npm install
npm run seed              # loads demo data
npm run dev
```

**2. Frontend** (in a second terminal)
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Open http://localhost:5173 and log in with a demo account.

> ⚠️ `npm run seed` **wipes the database** before loading demo data. Never run it against data you want to keep.

### Environment variables

| Variable | Where | Meaning |
|---|---|---|
| `PORT` | backend | API port (default 5000) |
| `MONGO_URI` | backend | MongoDB connection string, **including the database name** |
| `JWT_SECRET` | backend | Long random secret used to sign tokens |
| `FRONTEND_URL` | backend | Allowed CORS origin(s), comma separated |
| `VITE_API_URL` | frontend | API base URL, ending in `/api` |

---

## 🔌 API reference

Base path: `/api`. "Staff" means Admin or Reception. Every route except health and login needs `Authorization: Bearer <token>`.

| Method | Route | Description | Role |
|---|---|---|---|
| GET | `/health` | Health check | Public |
| POST | `/auth/login` | Log in | Public |
| GET | `/dashboard` | Summary and recent activity | Staff |
| GET, POST | `/patients` | List, create | Staff |
| GET, PUT | `/patients/:id` | Profile with history, update | Staff |
| GET | `/doctors` | List | Staff |
| POST | `/doctors` | Add doctor | Admin |
| GET, POST | `/appointments` | List, book (409 on slot clash) | Staff |
| PATCH | `/appointments/:id/status` | Change status | Staff |
| POST | `/appointments/:id/consultation` | Save consultation, complete visit | Staff |
| GET | `/beds` | List | Staff |
| POST | `/beds` | Add bed | Admin |
| PATCH | `/beds/:id` | Set Available, Cleaning or Maintenance | Staff |
| GET, POST | `/admissions` | List, admit (409 if bed taken) | Staff |
| GET, POST | `/bills` | List, create | Staff |
| POST | `/bills/:id/items` | Add charge | Staff |
| GET, POST | `/bills/:id/payments` | List, record payment | Staff |
| GET | `/discharges` | List | Staff |
| POST | `/discharges` | Discharge (400 if dues; override is Admin only) | Staff / Admin |

---

## ☁️ Deployment

1. **MongoDB Atlas:** create a cluster and a database user with `readWrite` and `dbAdmin` on the `hims` database, and allow network access (`0.0.0.0/0` for Render's free tier).
2. **Render (backend):** Web Service with root `backend`, build `npm install`, start `npm start`. Set `MONGO_URI`, `JWT_SECRET` and `FRONTEND_URL`. Seed once from your machine with the Atlas URI.
3. **Vercel (frontend):** root `frontend`, preset Vite. Set `VITE_API_URL` to `https://<render-app>.onrender.com/api` (as a plain/Config variable) and redeploy after changing it.
4. Set `FRONTEND_URL` on Render to your Vercel URL (no path, no trailing slash) and redeploy.

---

## ⚠️ Known limitations

- Multi-step writes (discharge, payments) don't use database transactions, so a crash mid-request could leave partial data.
- Demo logins are visible on the login page and there is no user-management screen. Remove the demo buttons and add one before any real use.
- Not audited for real patient data. This is a portfolio / MVP project.

## 🗺️ Possible next steps

- Admin-only user management (create staff accounts and assign roles)
- Database transactions for discharge and payments
- Appointment and bill PDF export
- Automated tests and CI

---

## 👤 Author

**Vaibhav Dubey**, B.Tech IT (final year), Rajkiya Engineering College Bijnor

## 🤖 AI assistance disclosure

Claude (Anthropic) was used for scaffolding and development.
