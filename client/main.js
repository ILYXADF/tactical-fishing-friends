import { io } from 'socket.io-client';
import { WORLD, PLAYER_COLORS, getIslandById } from '../shared/gameData.js';
import { GameRenderer } from './renderer.js';
import { GameUI } from './ui.js';
import { sfx } from './audio.js';

const canvas = document.getElementById('game-canvas');
const renderer = new GameRenderer(canvas);
const socket = io();

const state = {
  joined: false,
  roomCode: 'COVE-1',
  localId: null,
  playerState: null,
  snapshot: null,
  selectedColor: PLAYER_COLORS[0],
  mouseScreen: { x: window.innerWidth * 0.65, y: window.innerHeight * 0.5 },
  mouseWorld: { x: 800, y: 500 },
  chargeState: { charging: false, power: 0, dir: 1 },
  input: {
    up: false,
    down: false,
    left: false,
    right: false,
    shooting: false,
    reeling: false,
    aimAngle: 0,
    activeSlot: 'rod',
  },
};

const ui = new GameUI({
  socket,
  getState: () => state,
  onSelectSlot: (slot) => {
    state.input.activeSlot = slot;
    socket.emit('input', { activeSlot: slot });
  },
});

// --- LOBBY SETUP ---
const colorPicker = document.getElementById('color-picker');
PLAYER_COLORS.forEach((hex, idx) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = `color-swatch ${idx === 0 ? 'selected' : ''}`;
  btn.style.background = hex;
  btn.addEventListener('click', () => {
    state.selectedColor = hex;
    colorPicker.querySelectorAll('.color-swatch').forEach((el) => el.classList.remove('selected'));
    btn.classList.add('selected');
  });
  colorPicker.appendChild(btn);
});

// Check URL ?room=XXXX
const urlParams = new URLSearchParams(window.location.search);
const urlRoom = urlParams.get('room');
if (urlRoom) {
  document.getElementById('room-code').value = urlRoom.toUpperCase().slice(0, 16);
}

// Saved callsign
const savedName = localStorage.getItem('tff_name');
if (savedName) {
  document.getElementById('player-name').value = savedName;
}

document.getElementById('random-room-btn').addEventListener('click', () => {
  const words = ['BASS', 'REEF', 'PIKE', 'SHARK', 'TUNA', 'MAGMA', 'FROST'];
  const w = words[Math.floor(Math.random() * words.length)];
  const num = Math.floor(10 + Math.random() * 89);
  document.getElementById('room-code').value = `${w}-${num}`;
});

document.getElementById('join-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = document.getElementById('player-name').value.trim() || 'Angler';
  const roomCode = document.getElementById('room-code').value.trim().toUpperCase() || 'COVE-1';
  localStorage.setItem('tff_name', name);

  socket.emit('joinRoom', { roomCode, name, color: state.selectedColor }, (ack) => {
    if (!ack?.ok) return;
    state.joined = true;
    state.roomCode = ack.roomCode;
    state.localId = ack.playerId;
    document.getElementById('lobby-overlay').classList.add('hidden');
    document.getElementById('hud').classList.remove('hidden');
    document.getElementById('hud-room-code').textContent = ack.roomCode;

    // Update browser URL cleanly without reload
    const nextUrl = new URL(window.location.href);
    nextUrl.searchParams.set('room', ack.roomCode);
    window.history.replaceState({}, '', nextUrl.toString());

    ui.showToast(`Deployed to ${ack.roomCode}! Walk to Captain Barnaby [E] or cast [Left-Click] off the pier!`, 'info');
  });
});

// --- SOCKET EVENTS ---
socket.on('playerState', (ps) => {
  const prevGold = state.playerState?.gold;
  state.playerState = ps;
  state.input.activeSlot = ps.activeSlot;
  if (prevGold !== undefined && ps.gold > prevGold) {
    sfx.coin();
  }
  ui.updatePlayerHud(ps);
  ui.refreshOpenModal();
});

socket.on('snapshot', (snap) => {
  state.snapshot = snap;
  ui.updateWorldHud(snap, state.localId);
});

socket.on('fx', (fx) => {
  renderer.spawnEffect(fx);
  if (fx.type === 'splash') sfx.splash(fx.big);
  if (fx.type === 'bite' && fx.playerId === state.localId) sfx.bite();
  if (fx.type === 'catch') sfx.catchFish();
  if (fx.type === 'shoot') sfx.shoot(fx.weaponId);
  if (fx.type === 'explosion') sfx.explosion();
  if (fx.type === 'boss_spawn') sfx.bossSpawn();
});

socket.on('feed', (msg) => {
  ui.appendFeed(msg);
});

socket.on('toast', (t) => {
  ui.showToast(t.text, t.kind);
});

// --- INPUT HANDLING ---
function isTypingInField() {
  const el = document.activeElement;
  return el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA');
}

function getNearbyInteraction() {
  const local = state.snapshot?.players?.find((p) => p.id === state.localId);
  if (!local) return null;
  const isl = getIslandById(state.snapshot.islandId);
  const dQuest = Math.hypot(local.x - isl.questNpc.x, local.y - isl.questNpc.y);
  if (dQuest < 95) return { type: 'quest', label: `Talk to ${isl.questNpc.name}` };

  const dShop = Math.hypot(local.x - isl.shopNpc.x, local.y - isl.shopNpc.y);
  if (dShop < 105) return { type: 'shop', label: `Open ${isl.shopNpc.name}` };

  const boatX = WORLD.SIDE_DOCK.x + WORLD.SIDE_DOCK.width;
  const boatY = WORLD.SIDE_DOCK.y + WORLD.SIDE_DOCK.height / 2;
  const dBoat = Math.hypot(local.x - boatX, local.y - boatY);
  if (dBoat < 110) return { type: 'map', label: 'Open Island Travel Map' };

  return null;
}

window.addEventListener('keydown', (e) => {
  if (!state.joined) return;
  if (e.key === 'Escape') {
    if (ui.isModalOpen()) {
      ui.closeModal();
      return;
    }
    if (isTypingInField()) {
      document.activeElement.blur();
      return;
    }
    socket.emit('cancelCast');
    return;
  }

  if (isTypingInField()) return;

  const k = e.key.toLowerCase();
  if (k === 'enter') {
    document.getElementById('chat-input').focus();
    e.preventDefault();
    return;
  }
  if (k === 'i') { ui.toggleModal('inventory'); return; }
  if (k === 'b') { ui.toggleModal('shop'); return; }
  if (k === 'j') { ui.toggleModal('quests'); return; }
  if (k === 'm') { ui.toggleModal('map'); return; }

  if (k === 'e') {
    const near = getNearbyInteraction();
    if (near) {
      ui.openModal(near.type === 'quest' ? 'quests' : near.type);
    }
    return;
  }

  if (ui.isModalOpen()) return;

  if (k === '1') {
    state.input.activeSlot = 'rod';
    socket.emit('input', { activeSlot: 'rod' });
  } else if (k === '2') {
    state.input.activeSlot = 'weapon';
    state.chargeState.charging = false;
    socket.emit('input', { activeSlot: 'weapon' });
  } else if (k === 'q') {
    state.input.activeSlot = state.input.activeSlot === 'rod' ? 'weapon' : 'rod';
    state.chargeState.charging = false;
    socket.emit('input', { activeSlot: state.input.activeSlot });
  } else if (k === 'r') {
    socket.emit('reload');
  } else if (k === ' ') {
    e.preventDefault();
    socket.emit('dash');
  }

  let changed = false;
  if (k === 'w' || k === 'arrowup') { state.input.up = true; changed = true; }
  if (k === 's' || k === 'arrowdown') { state.input.down = true; changed = true; }
  if (k === 'a' || k === 'arrowleft') { state.input.left = true; changed = true; }
  if (k === 'd' || k === 'arrowright') { state.input.right = true; changed = true; }
  if (changed) socket.emit('input', state.input);
});

window.addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase();
  let changed = false;
  if (k === 'w' || k === 'arrowup') { state.input.up = false; changed = true; }
  if (k === 's' || k === 'arrowdown') { state.input.down = false; changed = true; }
  if (k === 'a' || k === 'arrowleft') { state.input.left = false; changed = true; }
  if (k === 'd' || k === 'arrowright') { state.input.right = false; changed = true; }
  if (changed && state.joined) socket.emit('input', state.input);
});

canvas.addEventListener('mousemove', (e) => {
  state.mouseScreen.x = e.clientX;
  state.mouseScreen.y = e.clientY;
});

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

canvas.addEventListener('mousedown', (e) => {
  if (!state.joined || ui.isModalOpen()) return;
  const local = state.snapshot?.players?.find((p) => p.id === state.localId);
  if (!local) return;

  // Right-Click = Quick-Fire equipped firearm anytime!
  if (e.button === 2) {
    socket.emit('fireOnce', { aimAngle: state.input.aimAngle });
    return;
  }

  if (e.button !== 0) return;

  if (state.input.activeSlot === 'weapon') {
    state.input.shooting = true;
    socket.emit('input', { shooting: true, aimAngle: state.input.aimAngle });
    socket.emit('fireOnce', { aimAngle: state.input.aimAngle });
    return;
  }

  // Rod mode
  if (local.fishing) {
    if (local.fishing.state === 'waiting') {
      // Cancel cast on click while waiting
      socket.emit('cancelCast');
    } else {
      // Biting, reeling, or boss_hooked -> hold to reel!
      state.input.reeling = true;
      socket.emit('input', { reeling: true });
    }
  } else {
    state.chargeState.charging = true;
    state.chargeState.power = 0.25;
    state.chargeState.dir = 1;
  }
});

window.addEventListener('mouseup', (e) => {
  if (!state.joined) return;
  if (e.button === 0) {
    if (state.input.shooting) {
      state.input.shooting = false;
      socket.emit('input', { shooting: false });
    }
    if (state.input.reeling) {
      state.input.reeling = false;
      socket.emit('input', { reeling: false });
    }
    if (state.chargeState.charging) {
      state.chargeState.charging = false;
      socket.emit('cast', {
        targetX: state.mouseWorld.x,
        targetY: state.mouseWorld.y,
        power: state.chargeState.power,
      });
    }
  }
});

// --- MAIN LOOP ---
let lastFrame = performance.now();
let aimSyncTimer = 0;

function loop(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;

  // Convert mouse to world coords
  state.mouseWorld = renderer.screenToWorld(state.mouseScreen.x, state.mouseScreen.y);

  const local = state.snapshot?.players?.find((p) => p.id === state.localId);
  if (local) {
    const nextAngle = Math.atan2(state.mouseWorld.y - local.y, state.mouseWorld.x - local.x);
    state.input.aimAngle = nextAngle;
    aimSyncTimer += dt;
    if (aimSyncTimer >= 0.05) {
      aimSyncTimer = 0;
      socket.emit('input', { aimAngle: nextAngle });
    }
  }

  // Update cast charge bar
  if (state.chargeState.charging) {
    state.chargeState.power += dt * 1.15 * state.chargeState.dir;
    if (state.chargeState.power >= 1) {
      state.chargeState.power = 1;
      state.chargeState.dir = -1;
    } else if (state.chargeState.power <= 0.25) {
      state.chargeState.power = 0.25;
      state.chargeState.dir = 1;
    }
  }

  // Update proximity prompt
  if (state.joined && !ui.isModalOpen()) {
    ui.setInteractPrompt(getNearbyInteraction());
  } else {
    ui.setInteractPrompt(null);
  }

  renderer.render(dt, state);
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
