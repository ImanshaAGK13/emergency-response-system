export const registerSocketHandlers = (io) => {
  io.on('connection', (socket) => {
    console.log(`[Socket.IO] Client connected: ${socket.id}`);

    // Join room for specific department (police, medical, fire, dispatcher)
    socket.on('join:agency', (agencyName) => {
      socket.join(agencyName);
      console.log(`[Socket.IO] Socket ${socket.id} joined agency room: ${agencyName}`);
    });

    // Handle unit location / status broadcast
    socket.on('unit:update', (data) => {
      io.emit('unit:location_changed', data);
    });

    // Handle emergency chat message between dispatch and units
    socket.on('chat:message', (msg) => {
      io.emit('chat:broadcast', msg);
    });

    socket.on('disconnect', () => {
      console.log(`[Socket.IO] Client disconnected: ${socket.id}`);
    });
  });
};
