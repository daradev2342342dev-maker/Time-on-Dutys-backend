import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';

import applicationsRoutes from './routes/applications.js';
import dashboardRoutes from './routes/dashboard.js';
import attendanceRoutes from './routes/attendance.js';
import formBuilderRoutes from './routes/formBuilder.js';
import reportsRoutes from './routes/reports.js';
import { supabaseAdmin } from './services/supabase.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5050;

const defaultAllowedOrigins = [
  'https://time-on-dutys.vercel.app',
  'https://timeondutys.vercel.app',
  'http://localhost:5173',
];
const envOrigins = process.env.CLIENT_URL
  ? process.env.CLIENT_URL.split(',').map((o) => o.trim()).filter(Boolean)
  : [];
const allowedOrigins = Array.from(new Set([...defaultAllowedOrigins, ...envOrigins]));

app.use(helmet());
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, true);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);
app.options('*', cors());
app.use(express.json({ limit: '1mb' }));

app.get('/', (req, res) => {
  res.json({
    service: 'EMSCV Backend API',
    status: 'ok',
    frontend: 'http://localhost:5173',
    health: 'http://localhost:5050/api/health',
  });
});

app.get('/api', (req, res) => {
  res.json({
    service: 'EMSCV Backend API',
    status: 'ok',
    endpoints: [
      '/api/health',
      '/api/applications',
      '/api/dashboard',
      '/api/attendance',
      '/api/form-questions',
      '/api/reports',
    ],
  });
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timezone: 'Asia/Phnom_Penh', timestamp: new Date().toISOString() });
});

app.get('/api/supabase', async (req, res) => {
  try {
    const { error } = await supabaseAdmin.from('applications').select('id').limit(1);
    if (error) {
      return res.status(500).json({ status: 'error', supabase: 'disconnected', error: error.message });
    }
    return res.json({ status: 'ok', supabase: 'connected' });
  } catch (err) {
    return res.status(500).json({ status: 'error', supabase: 'disconnected', error: err.message });
  }
});

const clientBaseUrl = (process.env.CLIENT_URL || 'http://localhost:5173').split(',')[0].trim();

app.get(['/api/login', '/api/admin/login', '/login', '/admin/login'], (req, res) => {
  res.redirect(`${clientBaseUrl}/login`);
});

app.get(['/api/admin', '/admin', '/admin/*'], (req, res) => {
  res.redirect(`${clientBaseUrl}/admin`);
});

app.get(['/api/telegram', '/api/bot'], (req, res) => {
  const configured = Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID);
  const chatIds = (process.env.TELEGRAM_CHAT_ID || '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);
  res.json({
    status: configured ? 'ok' : 'not_configured',
    telegram: configured ? 'connected' : 'missing_credentials',
    chat_ids: chatIds,
  });
});

app.use('/api/applications', applicationsRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/form-questions', formBuilderRoutes);
app.use('/api/reports', reportsRoutes);

app.use((req, res) => {
  res.status(404).json({
    error: 'API route not found.',
    method: req.method,
    path: req.originalUrl,
  });
});

app.use((err, req, res, next) => {
  console.error('[Server Error]', err);
  res.status(500).json({ error: 'Internal server error.' });
});

app.listen(PORT, () => {
  console.log(`[EMSCV Server] Running on http://localhost:${PORT}`);
});
