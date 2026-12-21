import express from 'express';
import cors from 'cors';
import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import incidentRoutes from './routes/incidentRoutes.js';
import unitRoutes from './routes/unitRoutes.js';
import stationRoutes from './routes/stationRoutes.js';
import dispatchRoutes from './routes/dispatchRoutes.js';
import casualtyRoutes from './routes/casualtyRoutes.js';
import { advisoriesRouter, auditRouter, logsRouter } from './routes/logRoutes.js';

function getAllowedOrigins() {
  const configured = process.env.CLIENT_URL || 'http://localhost:5173';
  return configured
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

export function createApp() {
  const app = express();

  const allowedOrigins = getAllowedOrigins();
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error('CORS origin not allowed'));
      },
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      credentials: true,
    })
  );

  app.use(express.json({ limit: '1mb' }));

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', message: 'Aegis Command Emergency Response API is running' });
  });

  // Member 1: Users & Auth
  app.use('/api/auth', authRoutes);
  app.use('/api/users', userRoutes);
  // Member 2: Incidents
  app.use('/api/incidents', incidentRoutes);
  // Member 3: Response Units
  app.use('/api/units', unitRoutes);
  // Member 4: Stations
  app.use('/api/stations', stationRoutes);
  // Member 5: Dispatches
  app.use('/api/dispatches', dispatchRoutes);
  // Member 6: Casualties
  app.use('/api/casualties', casualtyRoutes);
  // Member 7: IncidentLogs, Advisories & Audit
  app.use('/api/logs', logsRouter);
  app.use('/api/advisories', advisoriesRouter);
  app.use('/api/audit', auditRouter);

  // Safe error handler (prevents leaking stack traces or sensitive fields)
  app.use((err, _req, res, _next) => {
    if (err?.message === 'CORS origin not allowed') {
      return res.status(403).json({ success: false, message: 'Origin not permitted by CORS policy.' });
    }
    if (err?.type === 'entity.parse.failed') {
      return res.status(400).json({ success: false, message: 'Malformed JSON request payload.' });
    }
    const status = err?.status || 500;
    return res.status(status).json({
      success: false,
      message: status >= 500 ? 'Internal server error.' : err.message || 'Request failed.',
    });
  });

  return app;
}

export default createApp;
