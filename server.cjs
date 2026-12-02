const express = require('express');
const http = require('http');
const path = require('path');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Serve your built Vite frontend from the 'dist' folder
app.use(express.static(path.join(__dirname, 'dist')));

// Multiplayer room logic
io.on('connection', (socket) => {
  socket.on('join-room', (roomId) => {
    socket.join(roomId);
    socket.to(roomId).emit('player-joined', socket.id);
  });

  socket.on('room-message', ({ roomId, data }) => {
    socket.to(roomId).emit('room-message', { sender: socket.id, data });
  });
});

// Send all other routes to your Vite app
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Fun-Math-bee server running on port ${PORT}`);
});
