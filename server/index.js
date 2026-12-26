import express from 'express';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import { GameRoom } from './GameRoom.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');

const PORT = Number(process.env.PORT) || 3001;

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
  },
});

const rooms = new Map(); // roomCode -> GameRoom

function getOrCreateRoom(code) {
  const normalized = String(code || 'COVE-1')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 16) || 'COVE-1';
  if (!rooms.has(normalized)) {
    rooms.set(normalized, new GameRoom(normalized, io));
  }
  return rooms.get(normalized);
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    rooms: rooms.size,
    players: [...rooms.values()].reduce((acc, r) => acc + r.getPlayerCount(), 0),
  });
});

// Serve production build if present
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

io.on('connection', (socket) => {
  let currentRoom = null;

  socket.on('joinRoom', ({ roomCode, name, color }, ack) => {
    if (currentRoom) {
      currentRoom.removePlayer(socket.id);
      socket.leave(currentRoom.roomCode);
    }
    const room = getOrCreateRoom(roomCode);
    currentRoom = room;
    const player = room.addPlayer(socket, { name, color });
    if (typeof ack === 'function') {
      ack({ ok: true, roomCode: room.roomCode, playerId: player.id });
    }
  });

  socket.on('input', (data) => {
    currentRoom?.handleInput(socket.id, data);
  });

  socket.on('dash', () => {
    currentRoom?.handleDash(socket.id);
  });

  socket.on('reload', () => {
    currentRoom?.handleReload(socket.id);
  });

  socket.on('cast', (data) => {
    currentRoom?.handleCast(socket.id, data);
  });

  socket.on('cancelCast', () => {
    currentRoom?.handleCancelCast(socket.id);
  });

  socket.on('fireOnce', ({ aimAngle }) => {
    currentRoom?.handleFireOnce(socket.id, aimAngle);
  });

  socket.on('questAction', (data) => {
    currentRoom?.handleQuestAction(socket.id, data);
  });

  socket.on('shopAction', (data) => {
    currentRoom?.handleShopAction(socket.id, data);
  });

  socket.on('travel', (data) => {
    currentRoom?.handleTravel(socket.id, data);
  });

  socket.on('chat', ({ text }) => {
    currentRoom?.handleChat(socket.id, text);
  });

  socket.on('disconnect', () => {
    if (!currentRoom) return;
    currentRoom.removePlayer(socket.id);
    if (currentRoom.getPlayerCount() === 0) {
      currentRoom.destroy();
      rooms.delete(currentRoom.roomCode);
    }
    currentRoom = null;
  });
});

server.listen(PORT, () => {
  console.log(`[Tactical Fishing Friends] Server listening on http://localhost:${PORT}`);
});
