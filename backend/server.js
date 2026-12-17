import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import routes from './routes.js';

const { MONGO_URI, JWT_SECRET, FRONTEND_URL = 'http://localhost:5173', PORT = 5000 } = process.env;
if (!MONGO_URI || !JWT_SECRET) throw new Error('Set MONGO_URI and JWT_SECRET in .env');

const app = express();
app.use(cors({ origin: FRONTEND_URL.split(',').map(s => s.trim().replace(/\/$/, '')) }));
app.use(express.json());
app.get('/api/health', (_req, res) => res.json({ ok: true }));
app.use('/api', routes);
app.use((_req, res) => res.status(404).json({ message: 'Route not found' }));
app.use((err, _req, res, _next) => {
  if (err.code === 11000) return res.status(409).json({ message: 'Conflict: this record already exists (slot, bed number, active admission or bill)' });
  if (err.name === 'VersionError') return res.status(409).json({ message: 'Record changed meanwhile. Reload and retry.' });
  if (['ValidationError', 'CastError'].includes(err.name)) return res.status(400).json({ message: err.message });
  if (!err.status) console.error(err);
  res.status(err.status || 500).json({ message: err.status ? err.message : 'Server error' });
});

await mongoose.connect(MONGO_URI);
await Promise.all(Object.values(mongoose.models).map(m => m.init()));
app.listen(PORT, () => console.log(`API on port ${PORT}`));
