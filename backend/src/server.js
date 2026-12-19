import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import dotenv from 'dotenv';
import { connectDB } from './config/db.js';
import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import incidentRoutes from './routes/incidentRoutes.js';
import unitRoutes from './routes/unitRoutes.js';
import stationRoutes from './routes/stationRoutes.js';
import dispatchRoutes from './routes/dispatchRoutes.js';
import casualtyRoutes from './routes/casualtyRoutes.js';
import { advisoriesRouter, auditRouter, logsRouter } from './routes/logRoutes.js';
import { registerSocketHandlers } from './sockets/incidentSocket.js';

dotenv.config();

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
  },
});

// Attach io to express app so controllers can trigger socket events
app.set('io', io);

// Middleware
app.use(cors());
app.use(express.json());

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

// Register Socket.IO handlers
registerSocketHandlers(io);

// Connect DB & Start Server
const PORT = process.env.PORT || 5000;

connectDB().then(() => {
  server.listen(PORT, () => {
    console.log(`[Server] Emergency Response API running on port ${PORT}`);
  });
});
