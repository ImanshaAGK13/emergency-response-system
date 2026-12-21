import http from 'http';
import { Server } from 'socket.io';
import dotenv from 'dotenv';
import { createApp } from './app.js';
import { connectDB } from './config/db.js';
import { registerSocketHandlers } from './sockets/incidentSocket.js';

dotenv.config();

const app = createApp();
const server = http.createServer(app);

const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
  },
});

// Attach io to express app so controllers can trigger socket events
app.set('io', io);

// Register Socket.IO handlers
registerSocketHandlers(io);

// Connect DB & Start Server
const PORT = process.env.PORT || 5000;

connectDB().then(() => {
  server.listen(PORT, () => {
    console.log(`[Server] Emergency Response API running on port ${PORT}`);
  });
});
