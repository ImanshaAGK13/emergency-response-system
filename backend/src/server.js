import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import dotenv from 'dotenv';
import { connectDB } from './config/db.js';
import incidentRoutes from './routes/incidentRoutes.js';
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

// Routes
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Emergency Response API is running' });
});

app.use('/api/incidents', incidentRoutes);

// Register Socket.IO handlers
registerSocketHandlers(io);

// Connect DB & Start Server
const PORT = process.env.PORT || 5000;

connectDB().then(() => {
  server.listen(PORT, () => {
    console.log(`[Server] Emergency Response API running on port ${PORT}`);
  });
});
