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
  clientId: string;
  name: string;
  score: number;
  correctCount: number;
  wrongCount: number;
  streak: number;
  isHost: boolean;
  connected: boolean;
  disconnectTimer: ReturnType<typeof setTimeout> | null;
}

interface RoomRecord {
  roomId: string;
  roundId: number;
  status: 'waiting' | 'playing' | 'gameover';
  players: RoomPlayer[];
  settings: RoomSettings;
  endsAt: number | null;
  endedAt: number | null;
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

const DISCONNECT_GRACE_MS = 45_000;
const rooms = new Map<string, RoomRecord>();

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

function clearPlayerDisconnectTimer(player: RoomPlayer) {
  if (player.disconnectTimer) {
    clearTimeout(player.disconnectTimer);
    player.disconnectTimer = null;
  }
}

function serializeRoom(room: RoomRecord) {
  return {
    roomId: room.roomId,
    roundId: room.roundId,
    status: room.status,
    players: room.players.map(({ disconnectTimer: _dt, ...rest }) => rest),
    settings: room.settings,
    remainingMs:
      room.status === 'playing' && room.endsAt !== null
        ? Math.max(0, room.endsAt - Date.now())
        : null,
  };
}

function findPlayerInRoom(
  room: RoomRecord,
  clientId: string | undefined,
  socketId: string
): RoomPlayer | undefined {
  if (clientId) {
    const byClient = room.players.find((p) => p.clientId === clientId);
    if (byClient) return byClient;
  }
  return room.players.find((p) => p.id === socketId);
}

function finishRoomMatch(room: RoomRecord, io: Server) {
  if (room.status !== 'playing') return;
  if (room.endTimeout) {
    clearTimeout(room.endTimeout);
    room.endTimeout = null;
  }
  room.status = 'gameover';
  room.endsAt = null;
  room.endedAt = Date.now();
  io.to(room.roomId).emit('room:state', serializeRoom(room));
}

function removePlayerImmediately(
  io: Server,
  socketId: string,
  clientId?: string,
  excludeRoomId?: string
) {
  for (const [roomId, room] of rooms.entries()) {
    if (excludeRoomId && roomId === excludeRoomId) continue;
    const idx = room.players.findIndex(
      (p) => (clientId && p.clientId === clientId) || p.id === socketId
    );
    if (idx !== -1) {
      clearPlayerDisconnectTimer(room.players[idx]);
      room.players.splice(idx, 1);
      if (room.players.length === 0) {
        if (room.endTimeout) clearTimeout(room.endTimeout);
        rooms.delete(roomId);
      } else {
        if (!room.players.some((p) => p.isHost)) {
          const nextHost = room.players.find((p) => p.connected) ?? room.players[0];
          nextHost.isHost = true;
        }
        io.to(roomId).emit('room:state', serializeRoom(room));
      }
    }
  }
}

function handleSocketDisconnect(socketId: string, io: Server) {
  for (const [roomId, room] of rooms.entries()) {
    const player = room.players.find((p) => p.id === socketId);
    if (!player) continue;

    player.connected = false;
    clearPlayerDisconnectTimer(player);

    const targetClientId = player.clientId;
    player.disconnectTimer = setTimeout(() => {
      const currentRoom = rooms.get(roomId);
      if (!currentRoom) return;
      const currentPlayerIdx = currentRoom.players.findIndex(
        (p) => p.clientId === targetClientId
      );
      if (currentPlayerIdx === -1) return;
      const currentPlayer = currentRoom.players[currentPlayerIdx];
      if (currentPlayer.connected) return;

      // Keep disconnected players on active/completed scoreboards unless everyone left
      const anyConnected = currentRoom.players.some((p) => p.connected);
      if (!anyConnected) {
        if (currentRoom.endTimeout) clearTimeout(currentRoom.endTimeout);
        currentRoom.players.forEach(clearPlayerDisconnectTimer);
        rooms.delete(roomId);
        return;
      }

      if (currentRoom.status === 'waiting') {
        clearPlayerDisconnectTimer(currentPlayer);
        currentRoom.players.splice(currentPlayerIdx, 1);
        if (!currentRoom.players.some((p) => p.isHost)) {
          const nextHost = currentRoom.players.find((p) => p.connected) ?? currentRoom.players[0];
          if (nextHost) nextHost.isHost = true;
        }
        io.to(roomId).emit('room:state', serializeRoom(currentRoom));
      }
    }, DISCONNECT_GRACE_MS);

    io.to(roomId).emit('room:state', serializeRoom(room));
  }
}

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const io = new Server(server, {
    cors: { origin: '*' },
    transports: ['websocket', 'polling'],
    pingInterval: 10000,
    pingTimeout: 10000,
  });

  io.on('connection', (socket) => {
    socket.on(
      'room:create',
      (payload: { playerName?: string; clientId?: string; settings?: RoomSettings } = {}) => {
        const safeName = (payload.playerName || '').trim().slice(0, 20);
        if (!safeName) {
          socket.emit('room:error', { message: 'Please enter your name or nickname first.' });
          return;
        }

        const safeClientId = (payload.clientId || '').trim() || socket.id;
        removePlayerImmediately(io, socket.id, safeClientId);

        const roomId = generateRoomCode();
        const settings: RoomSettings = payload.settings
          ? { ...DEFAULT_SETTINGS, ...payload.settings }
          : { ...DEFAULT_SETTINGS };

        const room: RoomRecord = {
          roomId,
          roundId: 0,
          status: 'waiting',
          players: [
            {
              id: socket.id,
              clientId: safeClientId,
              name: safeName,
              score: 0,
              correctCount: 0,
              wrongCount: 0,
              streak: 0,
              isHost: true,
              connected: true,
              disconnectTimer: null,
            },
          ],
          settings,
          endsAt: null,
          endedAt: null,
          endTimeout: null,
        };

        rooms.set(roomId, room);
        socket.join(roomId);
        socket.emit('room:state', serializeRoom(room));
      }
    );

    socket.on(
      'room:join',
      (payload: { roomId?: string; playerName?: string; clientId?: string } = {}) => {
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

        const safeClientId = (payload.clientId || '').trim() || socket.id;
        removePlayerImmediately(io, socket.id, safeClientId, cleanId);

        const existing = room.players.find((p) => p.clientId === safeClientId);
        if (existing) {
          clearPlayerDisconnectTimer(existing);
          existing.id = socket.id;
          existing.name = safeName;
          existing.connected = true;
        } else {
          room.players.push({
            id: socket.id,
            clientId: safeClientId,
            name: safeName,
            score: 0,
            correctCount: 0,
            wrongCount: 0,
            streak: 0,
            isHost: room.players.length === 0,
            connected: true,
            disconnectTimer: null,
          });
        }

        socket.join(cleanId);
        io.to(cleanId).emit('room:state', serializeRoom(room));
      }
    );

    socket.on(
      'room:rejoin',
      (
        payload: {
          roomId?: string;
          clientId?: string;
          playerName?: string;
          roundId?: number;
          score?: number;
          correctCount?: number;
          wrongCount?: number;
          streak?: number;
        } = {}
      ) => {
        const cleanId = (payload.roomId || '').trim().toUpperCase();
        if (!cleanId) return;

        const room = rooms.get(cleanId);
        if (!room) {
          socket.emit('room:error', { message: `Room "${cleanId}" has ended.` });
          return;
        }

        const safeClientId = (payload.clientId || '').trim();
        const existing = findPlayerInRoom(room, safeClientId, socket.id);
        const safeName = (payload.playerName || '').trim().slice(0, 20);

        if (existing) {
          clearPlayerDisconnectTimer(existing);
          existing.id = socket.id;
          existing.connected = true;
          if (safeName) existing.name = safeName;

          if (
            room.status === 'playing' &&
            typeof payload.roundId === 'number' &&
            payload.roundId === room.roundId
          ) {
            const clientAttempts = (payload.correctCount ?? 0) + (payload.wrongCount ?? 0);
            const serverAttempts = existing.correctCount + existing.wrongCount;
            if (clientAttempts > serverAttempts) {
              if (typeof payload.score === 'number') existing.score = payload.score;
              if (typeof payload.correctCount === 'number') existing.correctCount = payload.correctCount;
              if (typeof payload.wrongCount === 'number') existing.wrongCount = payload.wrongCount;
              if (typeof payload.streak === 'number') existing.streak = payload.streak;
            }
          }
        } else if (safeName && safeClientId) {
          room.players.push({
            id: socket.id,
            clientId: safeClientId,
            name: safeName,
            score: 0,
            correctCount: 0,
            wrongCount: 0,
            streak: 0,
            isHost: room.players.length === 0,
            connected: true,
            disconnectTimer: null,
          });
        } else {
          return;
        }

        if (room.status === 'playing' && room.endsAt !== null && Date.now() >= room.endsAt) {
          socket.join(cleanId);
          finishRoomMatch(room, io);
          return;
        }

        socket.join(cleanId);
        io.to(cleanId).emit('room:state', serializeRoom(room));
      }
    );

    socket.on(
      'room:update-settings',
      (payload: { roomId?: string; clientId?: string; settings?: Partial<RoomSettings> } = {}) => {
        const cleanId = (payload.roomId || '').trim().toUpperCase();
        const room = rooms.get(cleanId);
        if (!room || !payload.settings) return;

        const player = findPlayerInRoom(room, payload.clientId, socket.id);
        if (!player) return;

        clearPlayerDisconnectTimer(player);
        player.id = socket.id;
        player.connected = true;
        socket.join(cleanId);

        room.settings = {
          ...room.settings,
          ...payload.settings,
          operations:
            Array.isArray(payload.settings.operations) && payload.settings.operations.length > 0
              ? payload.settings.operations
              : room.settings.operations,
        };
        io.to(cleanId).emit('room:state', serializeRoom(room));
      }
    );

    socket.on('room:start', (payload: { roomId?: string; clientId?: string } = {}) => {
      const cleanId = (payload.roomId || '').trim().toUpperCase();
      const room = rooms.get(cleanId);
      if (!room) return;

      const starter = findPlayerInRoom(room, payload.clientId, socket.id);
      if (!starter) return;

      clearPlayerDisconnectTimer(starter);
      starter.id = socket.id;
      starter.connected = true;
      socket.join(cleanId);

      if (room.endTimeout) {
        clearTimeout(room.endTimeout);
        room.endTimeout = null;
      }

      room.roundId += 1;
      room.players = room.players.map((p) => ({
        ...p,
        score: 0,
        correctCount: 0,
        wrongCount: 0,
        streak: 0,
      }));
      room.status = 'playing';
      room.endedAt = null;
      const durationMs = Math.max(15, Math.min(300, room.settings.durationSec || 60)) * 1000;
      room.endsAt = Date.now() + durationMs;

      const startedRoundId = room.roundId;
      room.endTimeout = setTimeout(() => {
        const activeRoom = rooms.get(cleanId);
        if (!activeRoom || activeRoom.status !== 'playing' || activeRoom.roundId !== startedRoundId) {
          return;
        }
        finishRoomMatch(activeRoom, io);
      }, durationMs + 50);

      io.to(cleanId).emit('room:state', serializeRoom(room));
    });

    socket.on(
      'room:score',
      (
        payload: {
          roomId?: string;
          clientId?: string;
          roundId?: number;
          score?: number;
          correctCount?: number;
          wrongCount?: number;
          streak?: number;
        } = {}
      ) => {
        const cleanId = (payload.roomId || '').trim().toUpperCase();
        const room = rooms.get(cleanId);
        if (!room) return;

        const withinEndGrace =
          room.status === 'gameover' &&
          typeof payload.roundId === 'number' &&
          payload.roundId === room.roundId &&
          room.endedAt !== null &&
          Date.now() - room.endedAt < 1500;

        if (room.status !== 'playing' && !withinEndGrace) return;
        if (typeof payload.roundId === 'number' && payload.roundId !== room.roundId) return;

        const player = findPlayerInRoom(room, payload.clientId, socket.id);
        if (!player) return;

        clearPlayerDisconnectTimer(player);
        player.id = socket.id;
        player.connected = true;
        socket.join(cleanId);

        if (typeof payload.score === 'number') player.score = payload.score;
        if (typeof payload.correctCount === 'number') player.correctCount = payload.correctCount;
        if (typeof payload.wrongCount === 'number') player.wrongCount = payload.wrongCount;
        if (typeof payload.streak === 'number') player.streak = payload.streak;

        io.to(cleanId).emit('room:state', serializeRoom(room));
      }
    );

    socket.on(
      'room:finish',
      (payload: { roomId?: string; clientId?: string; roundId?: number; force?: boolean } = {}) => {
        const cleanId = (payload.roomId || '').trim().toUpperCase();
        const room = rooms.get(cleanId);
        if (!room) return;

        const player = findPlayerInRoom(room, payload.clientId, socket.id);
        if (!player) return;

        clearPlayerDisconnectTimer(player);
        player.id = socket.id;
        player.connected = true;
        socket.join(cleanId);

        if (room.status !== 'playing') {
          socket.emit('room:state', serializeRoom(room));
          return;
        }

        if (typeof payload.roundId === 'number' && payload.roundId !== room.roundId) return;

        const timerExpired = room.endsAt !== null && Date.now() >= room.endsAt - 1000;
        if (payload.force === true || timerExpired) {
          finishRoomMatch(room, io);
        } else {
          socket.emit('room:state', serializeRoom(room));
        }
      }
    );

    socket.on('room:sync', (payload: { roomId?: string; clientId?: string } = {}) => {
      const cleanId = (payload.roomId || '').trim().toUpperCase();
      const room = rooms.get(cleanId);
      if (!room) return;

      const player = findPlayerInRoom(room, payload.clientId, socket.id);
      if (!player) return;

      clearPlayerDisconnectTimer(player);
      player.id = socket.id;
      player.connected = true;
      socket.join(cleanId);

      if (room.status === 'playing' && room.endsAt !== null && Date.now() >= room.endsAt) {
        finishRoomMatch(room, io);
        return;
      }

      socket.emit('room:state', serializeRoom(room));
    });

    socket.on('room:return-lobby', (payload: { roomId?: string; clientId?: string } = {}) => {
      const cleanId = (payload.roomId || '').trim().toUpperCase();
      const room = rooms.get(cleanId);
      if (!room) return;

      const player = findPlayerInRoom(room, payload.clientId, socket.id);
      if (!player) return;

      clearPlayerDisconnectTimer(player);
      player.id = socket.id;
      player.connected = true;
      socket.join(cleanId);

      if (room.endTimeout) {
        clearTimeout(room.endTimeout);
        room.endTimeout = null;
      }
      room.status = 'waiting';
      room.endsAt = null;
      room.endedAt = null;
      io.to(cleanId).emit('room:state', serializeRoom(room));
    });

    socket.on('room:leave', (payload: { roomId?: string; clientId?: string } = {}) => {
      for (const roomId of socket.rooms) {
        if (roomId !== socket.id) {
          socket.leave(roomId);
        }
      }
      removePlayerImmediately(io, socket.id, payload?.clientId);
    });

    socket.on('disconnect', () => {
      handleSocketDisconnect(socket.id, io);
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
