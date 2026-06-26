const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

app.use(cors());
app.use(express.static(path.join(__dirname, 'public')));

const rooms = new Map();

io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  socket.on('create-room', (callback) => {
    const roomId = Math.random().toString(36).substring(2, 8);
    rooms.set(roomId, {
      broadcaster: socket.id,
      viewers: new Set(),
      isLive: false
    });
    socket.join(roomId);
    socket.roomId = roomId;
    socket.role = 'broadcaster';
    callback({ roomId });
    console.log(`Room created: ${roomId} by ${socket.id}`);
  });

  socket.on('join-room', (roomId, callback) => {
    const room = rooms.get(roomId);
    if (!room) {
      callback({ error: 'Room not found' });
      return;
    }
    room.viewers.add(socket.id);
    socket.join(roomId);
    socket.roomId = roomId;
    socket.role = 'viewer';
    callback({ success: true });
    io.to(room.broadcaster).emit('viewer-joined', socket.id);
    io.to(roomId).emit('viewer-count', room.viewers.size);
    console.log(`Viewer ${socket.id} joined room ${roomId}`);
  });

  socket.on('broadcaster-ready', (roomId) => {
    const room = rooms.get(roomId);
    if (room) {
      room.isLive = true;
      io.to(roomId).emit('stream-live', { isLive: true });
      console.log(`Room ${roomId} is now live`);
    }
  });

  socket.on('offer', (data) => {
    io.to(data.target).emit('offer', {
      sdp: data.sdp,
      broadcaster: socket.id
    });
  });

  socket.on('answer', (data) => {
    io.to(data.broadcaster).emit('answer', {
      sdp: data.sdp,
      viewer: socket.id
    });
  });

  socket.on('ice-candidate', (data) => {
    io.to(data.target).emit('ice-candidate', {
      candidate: data.candidate,
      sender: socket.id
    });
  });

  socket.on('chat-message', (data) => {
    io.to(data.roomId).emit('chat-message', {
      message: data.message,
      username: data.username,
      timestamp: new Date().toISOString()
    });
  });

  socket.on('stop-stream', (roomId) => {
    const room = rooms.get(roomId);
    if (room) {
      room.isLive = false;
      io.to(roomId).emit('stream-live', { isLive: false });
      console.log(`Room ${roomId} stopped streaming`);
    }
  });

  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
    if (socket.roomId) {
      const room = rooms.get(socket.roomId);
      if (room) {
        if (socket.role === 'broadcaster') {
          io.to(socket.roomId).emit('stream-ended');
          rooms.delete(socket.roomId);
          console.log(`Room ${socket.roomId} closed (broadcaster left)`);
        } else if (socket.role === 'viewer') {
          room.viewers.delete(socket.id);
          io.to(room.broadcaster).emit('viewer-left', socket.id);
          io.to(socket.roomId).emit('viewer-count', room.viewers.size);
          console.log(`Viewer ${socket.id} left room ${socket.roomId}`);
        }
      }
    }
  });
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
