# HIMS MVP
Hospital Information Management System: patients, appointments, consultations, beds, admissions, billing, discharge.

**Stack:** Node, Express 5, MongoDB/Mongoose, JWT, bcryptjs; React (Vite), Tailwind, React Router, Axios, Lucide.

## Local setup (Node 18.19+, MongoDB local or Atlas)
    cd backend && cp .env.example .env && npm install && npm run seed && npm run dev
    cd frontend && cp .env.example .env && npm install && npm run dev
`npm run seed` **drops the database** before loading demo data. Never run it on real data.

| Variable | Where | Meaning |
|---|---|---|
| PORT | backend | API port |
| MONGO_URI | backend | MongoDB connection string, including database name |
| JWT_SECRET | backend | Long random secret |
| FRONTEND_URL | backend | Allowed CORS origin(s), comma separated |
| VITE_API_URL | frontend | API base URL ending in /api |

## Demo logins
- Admin: admin@hims.demo / Admin@123
- Reception: reception@hims.demo / Reception@123

## API (prefix /api)
"Staff" means Admin or Reception. All routes except health and login need `Authorization: Bearer <token>`.

| Method | Route | Description | Role |
|---|---|---|---|
| GET | /health | Health check | Public |
| POST | /auth/login | Log in | Public |
| GET | /dashboard | Summary and recent activity | Staff |
| GET, POST | /patients | List, create | Staff |
| GET, PUT | /patients/:id | Profile with history, update | Staff |
| GET | /doctors | List | Staff |
| POST | /doctors | Add doctor | Admin |
| GET, POST | /appointments | List, book (409 on slot clash) | Staff |
| PATCH | /appointments/:id/status | Change status | Staff |
| POST | /appointments/:id/consultation | Save consultation, complete visit | Staff |
| GET | /beds | List | Staff |
| POST | /beds | Add bed | Admin |
| PATCH | /beds/:id | Set Available, Cleaning or Maintenance | Staff |
| GET, POST | /admissions | List, admit (409 if bed taken) | Staff |
| GET, POST | /bills | List, create | Staff |
| POST | /bills/:id/items | Add charge | Staff |
| GET, POST | /bills/:id/payments | List, record payment | Staff |
| GET | /discharges | List | Staff |
| POST | /discharges | Discharge (400 if dues; override is Admin only) | Staff / Admin |

## Deployment
1. **Atlas:** create a cluster and database user, allow your backend's IPs, copy the connection string.
2. **Render (backend):** Web Service, root `backend`, build `npm install`, start `npm start`, set MONGO_URI, JWT_SECRET, FRONTEND_URL. Seed once from your machine with the Atlas URI.
3. **Vercel (frontend):** root `frontend`, preset Vite, set VITE_API_URL to `https://<render-app>.onrender.com/api`. `vercel.json` handles SPA routing.
4. Set FRONTEND_URL on Render to the Vercel URL (no path) and redeploy.

## Known limits
- Multi-step writes (discharge, payment) don't use transactions; a crash mid-request can leave partial data.
- Demo logins are visible on the login page; remove them for real use. Not audited for real patient data.

## AI Assistance Disclosure
Claude (Anthropic) was used for scaffolding and development.
