import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { Server } from 'socket.io';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface RoomSettings {
  level: number;
  preset: string;
  operations: string[];
  minNumber: number;
  maxNumber: number;
  allowNegatives: boolean;
  durationSec: number;
}

interface RoomPlayer {
  id: string;
  name: string;
  score: number;
  correctCount: number;
  wrongCount: number;
  streak: number;
  isHost: boolean;
}

interface RoomRecord {
  roomId: string;
  status: 'waiting' | 'playing' | 'gameover';
  players: RoomPlayer[];
  settings: RoomSettings;
  endsAt: number | null;
  endTimeout: ReturnType<typeof setTimeout> | null;
}

const DEFAULT_SETTINGS: RoomSettings = {
  level: 4,
  preset: 'medium',
  operations: ['add', 'subtract', 'multiply', 'divide'],
  minNumber: 4,
  maxNumber: 60,
  allowNegatives: false,
  durationSec: 60,
};

const rooms = new Map<string, RoomRecord>();

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

function serializeRoom(room: RoomRecord) {
  return {
    roomId: room.roomId,
    status: room.status,
    players: room.players,
    settings: room.settings,
    endsAt: room.endsAt,
  };
}

function removePlayerFromAllRooms(socketId: string, io: Server) {
  for (const [roomId, room] of rooms.entries()) {
    const idx = room.players.findIndex((p) => p.id === socketId);
    if (idx !== -1) {
      room.players.splice(idx, 1);
      if (room.players.length === 0) {
        if (room.endTimeout) clearTimeout(room.endTimeout);
        rooms.delete(roomId);
      } else {
        if (!room.players.some((p) => p.isHost)) {
          room.players[0].isHost = true;
        }
        io.to(roomId).emit('room:state', serializeRoom(room));
      }
    }
  }
}

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const io = new Server(server, {
    cors: { origin: '*' },
  });

  io.on('connection', (socket) => {
    socket.on('room:create', (payload: { playerName?: string; settings?: RoomSettings } = {}) => {
      const safeName = (payload.playerName || '').trim().slice(0, 20);
      if (!safeName) {
        socket.emit('room:error', { message: 'Please enter your name or nickname first.' });
        return;
      }

      removePlayerFromAllRooms(socket.id, io);
      const roomId = generateRoomCode();
      const settings: RoomSettings = payload.settings
        ? { ...DEFAULT_SETTINGS, ...payload.settings }
        : { ...DEFAULT_SETTINGS };

      const room: RoomRecord = {
        roomId,
        status: 'waiting',
        players: [
          {
            id: socket.id,
            name: safeName,
            score: 0,
            correctCount: 0,
            wrongCount: 0,
            streak: 0,
            isHost: true,
          },
        ],
        settings,
        endsAt: null,
        endTimeout: null,
      };

      rooms.set(roomId, room);
      socket.join(roomId);
      socket.emit('room:state', serializeRoom(room));
    });

    socket.on('room:join', (payload: { roomId?: string; playerName?: string } = {}) => {
      const safeName = (payload.playerName || '').trim().slice(0, 20);
      if (!safeName) {
        socket.emit('room:error', { message: 'Please enter your name or nickname first.' });
        return;
      }

      const cleanId = (payload.roomId || '').trim().toUpperCase();
      if (!cleanId) {
        socket.emit('room:error', { message: 'Enter a valid room code.' });
        return;
      }

      const room = rooms.get(cleanId);
      if (!room) {
        socket.emit('room:error', { message: `Room "${cleanId}" was not found.` });
        return;
      }

      removePlayerFromAllRooms(socket.id, io);

      room.players.push({
        id: socket.id,
        name: safeName,
        score: 0,
        correctCount: 0,
        wrongCount: 0,
        streak: 0,
        isHost: false,
      });

      socket.join(cleanId);
      io.to(cleanId).emit('room:state', serializeRoom(room));
    });

    socket.on('room:update-settings', (payload: { roomId?: string; settings?: Partial<RoomSettings> } = {}) => {
      const cleanId = (payload.roomId || '').trim().toUpperCase();
      const room = rooms.get(cleanId);
      if (!room || !payload.settings) return;
      if (!room.players.some((p) => p.id === socket.id)) return;

      room.settings = {
        ...room.settings,
        ...payload.settings,
        operations:
          Array.isArray(payload.settings.operations) && payload.settings.operations.length > 0
            ? payload.settings.operations
            : room.settings.operations,
      };
      io.to(cleanId).emit('room:state', serializeRoom(room));
    });

    socket.on('room:start', (payload: { roomId?: string } = {}) => {
      const cleanId = (payload.roomId || '').trim().toUpperCase();
      const room = rooms.get(cleanId);
      if (!room) return;
      if (!room.players.some((p) => p.id === socket.id)) return;

      if (room.endTimeout) {
        clearTimeout(room.endTimeout);
        room.endTimeout = null;
      }

      room.players = room.players.map((p) => ({
        ...p,
        score: 0,
        correctCount: 0,
        wrongCount: 0,
        streak: 0,
      }));
      room.status = 'playing';
      const durationMs = Math.max(15, Math.min(300, room.settings.durationSec || 60)) * 1000;
      room.endsAt = Date.now() + durationMs;

      room.endTimeout = setTimeout(() => {
        const activeRoom = rooms.get(cleanId);
        if (!activeRoom || activeRoom.status !== 'playing') return;
        activeRoom.status = 'gameover';
        activeRoom.endsAt = null;
        activeRoom.endTimeout = null;
        io.to(cleanId).emit('room:state', serializeRoom(activeRoom));
      }, durationMs + 150);

      io.to(cleanId).emit('room:state', serializeRoom(room));
    });

    socket.on(
      'room:score',
      (
        payload: {
          roomId?: string;
          score?: number;
          correctCount?: number;
          wrongCount?: number;
          streak?: number;
        } = {}
      ) => {
        const cleanId = (payload.roomId || '').trim().toUpperCase();
        const room = rooms.get(cleanId);
        if (!room || room.status !== 'playing') return;

        const player = room.players.find((p) => p.id === socket.id);
        if (!player) return;

        if (typeof payload.score === 'number') player.score = payload.score;
        if (typeof payload.correctCount === 'number') player.correctCount = payload.correctCount;
        if (typeof payload.wrongCount === 'number') player.wrongCount = payload.wrongCount;
        if (typeof payload.streak === 'number') player.streak = payload.streak;

        io.to(cleanId).emit('room:state', serializeRoom(room));
      }
    );

    socket.on('room:return-lobby', (payload: { roomId?: string } = {}) => {
      const cleanId = (payload.roomId || '').trim().toUpperCase();
      const room = rooms.get(cleanId);
      if (!room) return;
      if (!room.players.some((p) => p.id === socket.id)) return;

      if (room.endTimeout) {
        clearTimeout(room.endTimeout);
        room.endTimeout = null;
      }
      room.status = 'waiting';
      room.endsAt = null;
      io.to(cleanId).emit('room:state', serializeRoom(room));
    });

    socket.on('room:leave', () => {
      for (const roomId of socket.rooms) {
        if (roomId !== socket.id) {
          socket.leave(roomId);
        }
      }
      removePlayerFromAllRooms(socket.id, io);
    });

    socket.on('disconnect', () => {
      removePlayerFromAllRooms(socket.id, io);
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`BlitzMath Bee server running on port ${PORT}`);
  });
}

startServer();
