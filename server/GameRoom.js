import {
  WORLD,
  ISLANDS,
  WEAPONS,
  RODS,
  LURES,
  ROD_UPGRADE_CONFIG,
  getIslandById,
  getWeaponById,
  getLureById,
  getRodById,
  getRodUpgradeCost,
  getEffectiveRodStats,
  isPointWalkable,
  isPointWater,
} from '../shared/gameData.js';

let nextEntityId = 1;
const uid = (prefix) => `${prefix}_${nextEntityId++}`;

export class GameRoom {
  constructor(roomCode, io) {
    this.roomCode = roomCode;
    this.io = io;
    this.players = new Map(); // socketId -> player state
    this.roomUnlockedIsland = 1; // Shared co-op highest unlocked island
    this.islands = new Map(); // islandId -> dynamic island arena state

    for (const isl of ISLANDS) {
      this.islands.set(isl.id, {
        id: isl.id,
        boss: null,
        minions: [],
        projectiles: [],
        bossProjectiles: [],
        minionSpawnTimer: 5,
      });
    }

    this.lastTick = Date.now();
    this.snapshotCounter = 0;
    this.interval = setInterval(() => this.tick(), 1000 / 30); // 30 Hz authoritative server tick
  }

  destroy() {
    clearInterval(this.interval);
  }

  addPlayer(socket, { name, color }) {
    const cleanName = String(name || 'Angler').trim().slice(0, 18) || 'Angler';
    const player = {
      id: socket.id,
      name: cleanName,
      color: color || '#38bdf8',
      islandId: 1,
      unlockedIsland: this.roomUnlockedIsland,
      x: 340 + (Math.random() - 0.5) * 40,
      y: 495 + (Math.random() - 0.5) * 60,
      aimAngle: 0,
      hp: 100,
      maxHp: 100,
      deadTimer: 0,
      outOfCombatTimer: 0,
      dashTimer: 0,
      dashCooldown: 0,
      dashVx: 0,
      dashVy: 0,
      input: { up: false, down: false, left: false, right: false, shooting: false, reeling: false },
      activeSlot: 'rod', // 'rod' | 'weapon'

      // Progression & Economy
      gold: 80,
      ownedWeapons: ['glock18'],
      equippedWeapon: 'glock18',
      ammo: getWeaponById('glock18').magSize,
      reloadTimer: 0,
      fireCooldown: 0,

      ownedRods: ['bamboo'],
      equippedRod: 'bamboo',
      rodUpgrades: {
        bamboo: { castDistance: 0, lineStrength: 0, reelSpeed: 0 },
      },

      ownedLures: ['basic_bait'],
      equippedLure: 'basic_bait',

      fishBag: [], // { uid, fishId, name, islandId, rarity, value, color, weightKg, isQuestFish }
      quests: {}, // islandId -> { status: 'not_started' | 'active' | 'completed' }
      defeatedBosses: [],

      // Active Fishing Bobber State
      fishing: null, // { state: 'waiting' | 'biting' | 'reeling' | 'boss_hooked', x, y, timer, fish, progress, tension, lureId, bossId }
    };

    for (const isl of ISLANDS) {
      player.quests[isl.id] = { status: 'not_started' };
    }

    this.players.set(socket.id, player);
    socket.join(this.roomCode);

    this.broadcastFeed(`${player.name} joined room ${this.roomCode}!`, 'system');
    this.sendPrivateState(player);
    return player;
  }

  removePlayer(socketId) {
    const p = this.players.get(socketId);
    if (!p) return;
    this.players.delete(socketId);
    this.broadcastFeed(`${p.name} left the expedition.`, 'system');
  }

  getPlayerCount() {
    return this.players.size;
  }

  broadcastFeed(text, kind = 'info', islandId = null) {
    this.io.to(this.roomCode).emit('feed', { text, kind, islandId, ts: Date.now() });
  }

  broadcastEffect(islandId, effect) {
    for (const p of this.players.values()) {
      if (p.islandId === islandId) {
        this.io.to(p.id).emit('fx', effect);
      }
    }
  }

  sendPrivateState(player) {
    this.io.to(player.id).emit('playerState', {
      id: player.id,
      name: player.name,
      color: player.color,
      islandId: player.islandId,
      unlockedIsland: Math.max(player.unlockedIsland, this.roomUnlockedIsland),
      gold: player.gold,
      hp: Math.round(player.hp),
      maxHp: player.maxHp,
      activeSlot: player.activeSlot,
      ownedWeapons: player.ownedWeapons,
      equippedWeapon: player.equippedWeapon,
      ammo: player.ammo,
      reloadTimer: player.reloadTimer,
      ownedRods: player.ownedRods,
      equippedRod: player.equippedRod,
      rodUpgrades: player.rodUpgrades,
      ownedLures: player.ownedLures,
      equippedLure: player.equippedLure,
      fishBag: player.fishBag,
      quests: player.quests,
      defeatedBosses: player.defeatedBosses,
    });
  }

  // --- PLAYER INPUT & ACTIONS ---

  handleInput(socketId, data) {
    const p = this.players.get(socketId);
    if (!p) return;
    if (data.up !== undefined) p.input.up = !!data.up;
    if (data.down !== undefined) p.input.down = !!data.down;
    if (data.left !== undefined) p.input.left = !!data.left;
    if (data.right !== undefined) p.input.right = !!data.right;
    if (data.aimAngle !== undefined && Number.isFinite(data.aimAngle)) p.aimAngle = data.aimAngle;
    if (data.shooting !== undefined) p.input.shooting = !!data.shooting;
    if (data.reeling !== undefined) p.input.reeling = !!data.reeling;
    if (data.activeSlot === 'rod' || data.activeSlot === 'weapon') {
      p.activeSlot = data.activeSlot;
    }
  }

  handleDash(socketId) {
    const p = this.players.get(socketId);
    if (!p || p.deadTimer > 0 || p.dashCooldown > 0) return;
    let dx = (p.input.right ? 1 : 0) - (p.input.left ? 1 : 0);
    let dy = (p.input.down ? 1 : 0) - (p.input.up ? 1 : 0);
    if (dx === 0 && dy === 0) {
      dx = Math.cos(p.aimAngle);
      dy = Math.sin(p.aimAngle);
    } else {
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;
    }
    p.dashVx = dx * WORLD.DASH_SPEED;
    p.dashVy = dy * WORLD.DASH_SPEED;
    p.dashTimer = WORLD.DASH_DURATION;
    p.dashCooldown = WORLD.DASH_COOLDOWN;
    this.broadcastEffect(p.islandId, { type: 'dash', x: p.x, y: p.y, color: p.color });
  }

  handleReload(socketId) {
    const p = this.players.get(socketId);
    if (!p || p.deadTimer > 0 || p.reloadTimer > 0) return;
    const weapon = getWeaponById(p.equippedWeapon);
    if (p.ammo >= weapon.magSize) return;
    p.reloadTimer = weapon.reloadTime;
    this.sendPrivateState(p);
  }

  handleCast(socketId, { targetX, targetY, power }) {
    const p = this.players.get(socketId);
    if (!p || p.deadTimer > 0) return;
    const rodStats = getEffectiveRodStats(p.equippedRod, p.rodUpgrades);
    const clampedPower = Math.max(0.25, Math.min(1, Number(power) || 0.7));
    const maxDist = rodStats.castDistance;
    const angle = Math.atan2(targetY - p.y, targetX - p.x);
    const requestedDist = Math.hypot(targetX - p.x, targetY - p.y);
    const dist = Math.min(maxDist, Math.max(85, Math.min(requestedDist, maxDist * clampedPower)));

    let bx = p.x + Math.cos(angle) * dist;
    let by = p.y + Math.sin(angle) * dist;
    bx = Math.max(WORLD.WATER_MIN_X + 20, Math.min(WORLD.WIDTH - 40, bx));
    by = Math.max(50, Math.min(WORLD.HEIGHT - 50, by));

    if (!isPointWater(bx, by)) {
      // Nudge east into water if player aimed at dock edge
      bx = Math.max(bx, WORLD.DOCK.x + WORLD.DOCK.width + 35);
      if (!isPointWater(bx, by)) {
        this.io.to(p.id).emit('toast', { text: 'Aim into the open water to cast your line!', kind: 'warn' });
        return;
      }
    }

    const lure = getLureById(p.equippedLure);
    const arena = this.islands.get(p.islandId);

    // Check if casting onto an ACTIVE boss to hook & stagger it!
    if (arena.boss) {
      const distToBoss = Math.hypot(bx - arena.boss.x, by - arena.boss.y);
      if (distToBoss <= arena.boss.radius + 75) {
        p.fishing = {
          state: 'boss_hooked',
          x: arena.boss.x,
          y: arena.boss.y,
          progress: 0,
          tension: 12,
          lureId: lure.id,
          bossId: arena.boss.id,
        };
        arena.boss.hookedBy.add(p.id);
        this.broadcastEffect(p.islandId, { type: 'splash', x: arena.boss.x, y: arena.boss.y, big: true });
        this.io.to(p.id).emit('toast', { text: `Hooked ${arena.boss.name}! Reel to stagger & expose (+50% gun DMG)!`, kind: 'success' });
        return;
      }
    }

    // Check if using a Special Boss Lure for this island!
    if (lure.isBossLure) {
      if (lure.bossIslandId !== p.islandId) {
        const targetIsl = getIslandById(lure.bossIslandId);
        this.io.to(p.id).emit('toast', {
          text: `${lure.name} only works at ${targetIsl.name}!`,
          kind: 'warn',
        });
        return;
      }
      if (arena.boss) {
        this.io.to(p.id).emit('toast', { text: 'The Fish Boss is already surfaced! Hook it directly or open fire!', kind: 'info' });
        return;
      }
    }

    const waitBase = lure.isBossLure ? 2.1 : 3.6 / lure.biteRateMult;
    const waitTime = Math.max(1.0, waitBase * (0.75 + Math.random() * 0.5));

    p.fishing = {
      state: 'waiting',
      x: bx,
      y: by,
      timer: waitTime,
      fish: null,
      progress: 0,
      tension: 0,
      lureId: lure.id,
      bossId: null,
    };
    this.broadcastEffect(p.islandId, { type: 'splash', x: bx, y: by, big: false });
  }

  handleCancelCast(socketId) {
    const p = this.players.get(socketId);
    if (!p || !p.fishing) return;
    if (p.fishing.state === 'boss_hooked') {
      const arena = this.islands.get(p.islandId);
      if (arena.boss) arena.boss.hookedBy.delete(p.id);
    }
    p.fishing = null;
  }

  handleFireOnce(socketId, aimAngle) {
    const p = this.players.get(socketId);
    if (!p || p.deadTimer > 0) return;
    if (Number.isFinite(aimAngle)) p.aimAngle = aimAngle;
    this.tryFireWeapon(p);
  }

  tryFireWeapon(p) {
    if (p.deadTimer > 0 || p.fireCooldown > 0 || p.reloadTimer > 0) return;
    const weapon = getWeaponById(p.equippedWeapon);
    if (p.ammo <= 0) {
      p.reloadTimer = weapon.reloadTime;
      this.sendPrivateState(p);
      return;
    }

    p.ammo -= 1;
    p.fireCooldown = weapon.fireRate;
    p.outOfCombatTimer = 0;

    const arena = this.islands.get(p.islandId);
    const muzzleX = p.x + Math.cos(p.aimAngle) * 24;
    const muzzleY = p.y + Math.sin(p.aimAngle) * 24;

    for (let i = 0; i < weapon.pellets; i++) {
      const spreadOffset = (Math.random() - 0.5) * weapon.spread;
      const angle = p.aimAngle + spreadOffset;
      const isCrit = Math.random() < weapon.critChance;
      const dmg = Math.round(weapon.damage * (isCrit ? weapon.critMult : 1));
      arena.projectiles.push({
        id: uid('proj'),
        ownerId: p.id,
        weaponId: weapon.id,
        x: muzzleX,
        y: muzzleY,
        vx: Math.cos(angle) * weapon.projectileSpeed,
        vy: Math.sin(angle) * weapon.projectileSpeed,
        damage: dmg,
        isCrit,
        piercing: !!weapon.piercing,
        hitIds: new Set(),
        aoeRadius: weapon.aoeRadius || 0,
        color: weapon.color,
        life: 1.6,
      });
    }

    this.broadcastEffect(p.islandId, {
      type: 'shoot',
      weaponId: weapon.id,
      x: muzzleX,
      y: muzzleY,
      angle: p.aimAngle,
      color: weapon.color,
    });

    if (p.ammo === 0) {
      p.reloadTimer = weapon.reloadTime;
    }
    this.sendPrivateState(p);
  }

  // --- QUEST, SHOP & TRAVEL ACTIONS ---

  handleQuestAction(socketId, { action }) {
    const p = this.players.get(socketId);
    if (!p) return;
    const isl = getIslandById(p.islandId);
    const qNpc = isl.questNpc;
    const qState = p.quests[isl.id];

    if (action === 'accept') {
      if (qState.status === 'not_started') {
        qState.status = 'active';
        this.io.to(p.id).emit('toast', {
          text: `Quest Accepted: Catch ${qNpc.questCount} ${this.getFishName(isl, qNpc.questFishId)}!`,
          kind: 'info',
        });
        this.sendPrivateState(p);
      }
      return;
    }

    if (action === 'turn_in') {
      const matching = p.fishBag.filter((f) => f.fishId === qNpc.questFishId);
      if (matching.length < qNpc.questCount) {
        this.io.to(p.id).emit('toast', {
          text: `Need ${qNpc.questCount} ${this.getFishName(isl, qNpc.questFishId)} (you have ${matching.length}).`,
          kind: 'warn',
        });
        return;
      }

      // Remove exactly questCount matching fish
      let removed = 0;
      p.fishBag = p.fishBag.filter((f) => {
        if (f.fishId === qNpc.questFishId && removed < qNpc.questCount) {
          removed++;
          return false;
        }
        return true;
      });

      qState.status = 'completed';
      p.gold += qNpc.rewardGold;
      if (!p.ownedLures.includes(qNpc.rewardLureId)) {
        p.ownedLures.push(qNpc.rewardLureId);
      }
      p.equippedLure = qNpc.rewardLureId;

      const lure = getLureById(qNpc.rewardLureId);
      this.io.to(p.id).emit('toast', {
        text: `Quest Complete! +${qNpc.rewardGold}g & Equipped ${lure.name}! Cast into deep water to summon ${isl.boss.name}!`,
        kind: 'success',
      });
      this.broadcastFeed(`${p.name} unlocked the ${lure.name} at ${isl.name}!`, 'quest');
      this.sendPrivateState(p);
    }
  }

  getFishName(isl, fishId) {
    const f = isl.fishPool.find((x) => x.id === fishId);
    return f ? f.name : fishId;
  }

  handleShopAction(socketId, payload) {
    const p = this.players.get(socketId);
    if (!p) return;
    const { action, itemId, statKey } = payload || {};
    const unlockedMax = Math.max(p.unlockedIsland, this.roomUnlockedIsland);

    if (action === 'sell_fish') {
      const idx = p.fishBag.findIndex((f) => f.uid === itemId);
      if (idx === -1) return;
      const [sold] = p.fishBag.splice(idx, 1);
      p.gold += sold.value;
      this.io.to(p.id).emit('toast', { text: `Sold ${sold.name} for +${sold.value}g`, kind: 'success' });
      this.sendPrivateState(p);
      return;
    }

    if (action === 'sell_all_non_quest' || action === 'sell_all') {
      const keepQuest = action === 'sell_all_non_quest';
      const activeQuestFishIds = new Set();
      if (keepQuest) {
        for (const isl of ISLANDS) {
          if (p.quests[isl.id]?.status !== 'completed') {
            activeQuestFishIds.add(isl.questNpc.questFishId);
          }
        }
      }
      let earned = 0;
      let count = 0;
      p.fishBag = p.fishBag.filter((f) => {
        if (keepQuest && activeQuestFishIds.has(f.fishId)) return true;
        earned += f.value;
        count++;
        return false;
      });
      if (count === 0) {
        this.io.to(p.id).emit('toast', { text: 'No eligible fish to sell.', kind: 'info' });
        return;
      }
      p.gold += earned;
      this.io.to(p.id).emit('toast', { text: `Sold ${count} fish for +${earned}g!`, kind: 'success' });
      this.sendPrivateState(p);
      return;
    }

    if (action === 'buy_weapon') {
      const w = WEAPONS.find((x) => x.id === itemId);
      if (!w) return;
      if (p.ownedWeapons.includes(w.id)) {
        p.equippedWeapon = w.id;
        p.ammo = w.magSize;
        p.reloadTimer = 0;
        this.sendPrivateState(p);
        return;
      }
      if (w.unlockIsland > unlockedMax) {
        this.io.to(p.id).emit('toast', { text: `Unlock Island ${w.unlockIsland} to buy ${w.name}.`, kind: 'warn' });
        return;
      }
      if (p.gold < w.cost) {
        this.io.to(p.id).emit('toast', { text: `Need ${w.cost}g for ${w.name}.`, kind: 'warn' });
        return;
      }
      p.gold -= w.cost;
      p.ownedWeapons.push(w.id);
      p.equippedWeapon = w.id;
      p.ammo = w.magSize;
      p.reloadTimer = 0;
      this.io.to(p.id).emit('toast', { text: `Purchased & equipped ${w.name}!`, kind: 'success' });
      this.broadcastFeed(`${p.name} armed up with a ${w.name}!`, 'shop');
      this.sendPrivateState(p);
      return;
    }

    if (action === 'equip_weapon') {
      if (!p.ownedWeapons.includes(itemId)) return;
      const w = getWeaponById(itemId);
      p.equippedWeapon = w.id;
      p.ammo = w.magSize;
      p.reloadTimer = 0;
      this.sendPrivateState(p);
      return;
    }

    if (action === 'buy_rod') {
      const r = RODS.find((x) => x.id === itemId);
      if (!r) return;
      if (p.ownedRods.includes(r.id)) {
        p.equippedRod = r.id;
        this.sendPrivateState(p);
        return;
      }
      if (r.unlockIsland > unlockedMax) {
        this.io.to(p.id).emit('toast', { text: `Unlock Island ${r.unlockIsland} to buy ${r.name}.`, kind: 'warn' });
        return;
      }
      if (p.gold < r.cost) {
        this.io.to(p.id).emit('toast', { text: `Need ${r.cost}g for ${r.name}.`, kind: 'warn' });
        return;
      }
      p.gold -= r.cost;
      p.ownedRods.push(r.id);
      p.equippedRod = r.id;
      if (!p.rodUpgrades[r.id]) {
        p.rodUpgrades[r.id] = { castDistance: 0, lineStrength: 0, reelSpeed: 0 };
      }
      this.io.to(p.id).emit('toast', { text: `Purchased & equipped ${r.name}!`, kind: 'success' });
      this.sendPrivateState(p);
      return;
    }

    if (action === 'equip_rod') {
      if (!p.ownedRods.includes(itemId)) return;
      p.equippedRod = itemId;
      this.sendPrivateState(p);
      return;
    }

    if (action === 'upgrade_rod') {
      if (!['castDistance', 'lineStrength', 'reelSpeed'].includes(statKey)) return;
      const rod = getRodById(p.equippedRod);
      if (!p.rodUpgrades[rod.id]) {
        p.rodUpgrades[rod.id] = { castDistance: 0, lineStrength: 0, reelSpeed: 0 };
      }
      const curLvl = p.rodUpgrades[rod.id][statKey] || 0;
      if (curLvl >= ROD_UPGRADE_CONFIG.maxLevel) {
        this.io.to(p.id).emit('toast', { text: 'That stat is already maxed!', kind: 'info' });
        return;
      }
      const cost = getRodUpgradeCost(statKey, curLvl, rod.tier);
      if (p.gold < cost) {
        this.io.to(p.id).emit('toast', { text: `Need ${cost}g to upgrade.`, kind: 'warn' });
        return;
      }
      p.gold -= cost;
      p.rodUpgrades[rod.id][statKey] = curLvl + 1;
      this.io.to(p.id).emit('toast', {
        text: `Upgraded ${rod.name} ${ROD_UPGRADE_CONFIG.stats[statKey].label} to Lv ${curLvl + 1}!`,
        kind: 'success',
      });
      this.sendPrivateState(p);
      return;
    }

    if (action === 'buy_lure') {
      const l = LURES.find((x) => x.id === itemId);
      if (!l || l.isBossLure) return;
      if (p.ownedLures.includes(l.id)) {
        p.equippedLure = l.id;
        this.sendPrivateState(p);
        return;
      }
      if (l.unlockIsland > unlockedMax) {
        this.io.to(p.id).emit('toast', { text: `Unlock Island ${l.unlockIsland} to buy ${l.name}.`, kind: 'warn' });
        return;
      }
      if (p.gold < l.cost) {
        this.io.to(p.id).emit('toast', { text: `Need ${l.cost}g for ${l.name}.`, kind: 'warn' });
        return;
      }
      p.gold -= l.cost;
      p.ownedLures.push(l.id);
      p.equippedLure = l.id;
      this.io.to(p.id).emit('toast', { text: `Purchased & equipped ${l.name}!`, kind: 'success' });
      this.sendPrivateState(p);
      return;
    }

    if (action === 'equip_lure') {
      if (!p.ownedLures.includes(itemId)) return;
      p.equippedLure = itemId;
      this.sendPrivateState(p);
      return;
    }
  }

  handleTravel(socketId, { islandId }) {
    const p = this.players.get(socketId);
    if (!p) return;
    const targetId = Number(islandId);
    const unlockedMax = Math.max(p.unlockedIsland, this.roomUnlockedIsland);
    if (targetId < 1 || targetId > ISLANDS.length || targetId > unlockedMax) {
      this.io.to(p.id).emit('toast', { text: 'Defeat the previous Island Boss to unlock this island!', kind: 'warn' });
      return;
    }
    if (p.fishing) this.handleCancelCast(socketId);
    p.islandId = targetId;
    p.x = 345;
    p.y = 495 + (Math.random() - 0.5) * 40;
    p.hp = p.maxHp;
    p.deadTimer = 0;

    const isl = getIslandById(targetId);
    this.broadcastFeed(`${p.name} sailed to ${isl.name}!`, 'travel');
    this.sendPrivateState(p);
  }

  handleChat(socketId, text) {
    const p = this.players.get(socketId);
    if (!p) return;
    const clean = String(text || '').trim().slice(0, 100);
    if (!clean) return;
    this.broadcastFeed(`${p.name}: ${clean}`, 'chat');
  }

  // --- SIMULATION TICK ---

  tick() {
    const now = Date.now();
    const dt = Math.min(0.05, (now - this.lastTick) / 1000);
    this.lastTick = now;

    // 1. Update players
    for (const p of this.players.values()) {
      this.updatePlayer(p, dt);
    }

    // 2. Update each island arena that has active players
    for (const arena of this.islands.values()) {
      const islandPlayers = [...this.players.values()].filter((p) => p.islandId === arena.id);
      if (islandPlayers.length === 0) {
        // Keep arena tidy if empty
        arena.projectiles = [];
        arena.bossProjectiles = [];
        continue;
      }
      this.updateArena(arena, islandPlayers, dt);
    }

    // 3. Emit world snapshots to players per island
    this.snapshotCounter++;
    this.emitSnapshots();
  }

  updatePlayer(p, dt) {
    if (p.fireCooldown > 0) p.fireCooldown = Math.max(0, p.fireCooldown - dt);
    if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);

    if (p.reloadTimer > 0) {
      p.reloadTimer -= dt;
      if (p.reloadTimer <= 0) {
        p.reloadTimer = 0;
        p.ammo = getWeaponById(p.equippedWeapon).magSize;
        this.sendPrivateState(p);
      }
    }

    if (p.deadTimer > 0) {
      p.deadTimer -= dt;
      if (p.deadTimer <= 0) {
        p.deadTimer = 0;
        p.hp = p.maxHp;
        p.x = 310;
        p.y = 495;
        this.io.to(p.id).emit('toast', { text: 'Back in action!', kind: 'info' });
        this.sendPrivateState(p);
      }
      return;
    }

    // Slow HP regen out of combat
    p.outOfCombatTimer += dt;
    if (p.outOfCombatTimer > 5 && p.hp < p.maxHp) {
      p.hp = Math.min(p.maxHp, p.hp + 8 * dt);
    }

    // Movement
    let vx = 0;
    let vy = 0;
    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      vx = p.dashVx;
      vy = p.dashVy;
    } else {
      const mx = (p.input.right ? 1 : 0) - (p.input.left ? 1 : 0);
      const my = (p.input.down ? 1 : 0) - (p.input.up ? 1 : 0);
      if (mx !== 0 || my !== 0) {
        const len = Math.hypot(mx, my);
        // Slower while reeling
        const speedMult = p.fishing && (p.fishing.state === 'reeling' || p.fishing.state === 'boss_hooked') ? 0.55 : 1;
        vx = (mx / len) * WORLD.PLAYER_SPEED * speedMult;
        vy = (my / len) * WORLD.PLAYER_SPEED * speedMult;
      }
    }

    const nextX = p.x + vx * dt;
    const nextY = p.y + vy * dt;
    if (isPointWalkable(nextX, p.y)) p.x = nextX;
    if (isPointWalkable(p.x, nextY)) p.y = nextY;

    // Auto-fire if holding shoot button
    if (p.input.shooting && p.activeSlot === 'weapon') {
      this.tryFireWeapon(p);
    }

    // Fishing simulation
    if (p.fishing) {
      this.updateFishing(p, dt);
    }
  }

  updateFishing(p, dt) {
    const f = p.fishing;
    const isl = getIslandById(p.islandId);
    const rodStats = getEffectiveRodStats(p.equippedRod, p.rodUpgrades);
    const lure = getLureById(f.lureId);
    const arena = this.islands.get(p.islandId);

    if (f.state === 'waiting') {
      f.timer -= dt;
      if (f.timer <= 0) {
        if (lure.isBossLure && lure.bossIslandId === isl.id && !arena.boss) {
          // Summon the Fish Boss!
          this.summonBoss(arena, isl, f.x, f.y, p);
          return;
        }
        // Roll a fish from the island pool
        const fish = this.rollFish(isl, lure, p);
        f.state = 'biting';
        f.fish = fish;
        f.timer = 2.6; // Window to hook it!
        this.broadcastEffect(p.islandId, { type: 'bite', x: f.x, y: f.y, playerId: p.id });
        if (p.input.reeling) {
          f.state = 'reeling';
          f.progress = 12;
          f.tension = 15;
        }
      }
      return;
    }

    if (f.state === 'biting') {
      if (p.input.reeling) {
        f.state = 'reeling';
        f.progress = 15;
        f.tension = 15;
        return;
      }
      f.timer -= dt;
      if (f.timer <= 0) {
        p.fishing = null;
        this.io.to(p.id).emit('toast', { text: 'The fish got away! Click Left-Click on the splash to hook it.', kind: 'warn' });
      }
      return;
    }

    if (f.state === 'reeling') {
      const diff = f.fish.difficulty;
      // Bobber moves slightly toward player as progress increases
      if (p.input.reeling) {
        const gain = (28 * rodStats.reelSpeed) / Math.pow(diff, 0.55);
        const tensionGain = (34 * Math.pow(diff, 0.72)) / rodStats.lineStrength;
        f.progress = Math.min(100, f.progress + gain * dt);
        f.tension = Math.min(100, f.tension + tensionGain * dt);
        // Move bobber subtly toward player
        const dx = p.x - f.x;
        const dy = p.y - f.y;
        f.x += dx * 0.25 * dt;
        f.y += dy * 0.25 * dt;
      } else {
        const cool = 44 * Math.sqrt(rodStats.lineStrength);
        const slip = 8 * diff;
        f.tension = Math.max(0, f.tension - cool * dt);
        f.progress = Math.max(0, f.progress - slip * dt);
      }

      if (f.tension >= 100) {
        p.fishing = null;
        this.broadcastEffect(p.islandId, { type: 'snap', x: f.x, y: f.y });
        this.io.to(p.id).emit('toast', { text: 'Line snapped! Release click when tension peaks or upgrade Line Strength.', kind: 'error' });
        return;
      }

      if (f.progress >= 100) {
        this.completeCatch(p, f.fish, lure, isl);
        p.fishing = null;
      }
      return;
    }

    if (f.state === 'boss_hooked') {
      const boss = arena.boss;
      if (!boss) {
        p.fishing = null;
        return;
      }
      f.x = boss.x;
      f.y = boss.y;
      const pull = isl.boss.linePullStrength;
      if (p.input.reeling) {
        const gain = (32 * rodStats.reelSpeed) / Math.sqrt(pull);
        const tensionGain = (38 * pull) / rodStats.lineStrength;
        f.progress = Math.min(100, f.progress + gain * dt);
        f.tension = Math.min(100, f.tension + tensionGain * dt);
        // Gently tug boss slightly closer to dock
        boss.x = Math.max(WORLD.DOCK.x + WORLD.DOCK.width + boss.radius + 45, boss.x - 28 * dt);
      } else {
        f.tension = Math.max(0, f.tension - 40 * Math.sqrt(rodStats.lineStrength) * dt);
        f.progress = Math.max(0, f.progress - 7 * dt);
      }

      if (f.tension >= 100) {
        boss.hookedBy.delete(p.id);
        p.fishing = null;
        this.io.to(p.id).emit('toast', { text: 'Boss snapped your tether! Upgrade Line Strength to hold longer.', kind: 'warn' });
        return;
      }

      if (f.progress >= 100) {
        // Trigger STAGGER / EXPOSED on boss!
        boss.staggerTimer = Math.max(boss.staggerTimer, 6.5);
        boss.hookedBy.delete(p.id);
        const yankDmg = Math.round(65 * rodStats.lineStrength * rodStats.reelSpeed);
        this.damageBoss(arena, isl, yankDmg, p, true);
        p.fishing = null;
        this.broadcastFeed(`${p.name} staggered ${boss.name}! (+50% Firearm Damage for 6.5s!)`, 'boss');
        this.io.to(p.id).emit('toast', { text: `BOSS STAGGERED! Switch to weapon (2 / R-Click) for +50% DMG!`, kind: 'success' });
      }
    }
  }

  rollFish(isl, lure, player) {
    // Magnetic lure sunken gold crate chance
    if (lure.goldCrateChance && Math.random() < lure.goldCrateChance) {
      return {
        id: 'gold_crate',
        name: 'Sunken Gold Crate',
        rarity: 'Treasure',
        value: Math.round((85 + isl.id * 95) * (0.9 + Math.random() * 0.35)),
        difficulty: 1.0 + isl.id * 0.25,
        color: '#facc15',
        isCrate: true,
      };
    }

    const weighted = isl.fishPool.map((fish) => {
      let w = fish.weight;
      if (fish.isQuestFish) {
        const qActive = player.quests[isl.id]?.status === 'active';
        w *= 1 + (lure.questFishBonus || 0) + (qActive ? 0.35 : 0);
      }
      if (fish.rarity === 'Uncommon') w *= 1 + (lure.rarityBonus || 0) * 0.7;
      if (fish.rarity === 'Rare') w *= 1 + (lure.rarityBonus || 0) * 1.4;
      return { fish, w };
    });

    const total = weighted.reduce((acc, x) => acc + x.w, 0);
    let r = Math.random() * total;
    for (const item of weighted) {
      r -= item.w;
      if (r <= 0) return item.fish;
    }
    return isl.fishPool[0];
  }

  completeCatch(p, fish, lure, isl) {
    if (fish.isCrate) {
      p.gold += fish.value;
      this.broadcastEffect(p.islandId, { type: 'catch', x: p.x, y: p.y - 30, text: `+${fish.value}g CRATE!`, color: '#facc15' });
      this.io.to(p.id).emit('toast', { text: `Reeled up a Sunken Gold Crate worth +${fish.value}g!`, kind: 'success' });
      this.sendPrivateState(p);
      return;
    }

    const weightKg = Number((1.2 + Math.random() * 4.5 * isl.id).toFixed(1));
    const finalValue = Math.round(fish.value * (lure.valueMult || 1));
    p.fishBag.push({
      uid: uid('fish'),
      fishId: fish.id,
      name: fish.name,
      islandId: isl.id,
      rarity: fish.rarity,
      value: finalValue,
      color: fish.color,
      weightKg,
      isQuestFish: !!fish.isQuestFish,
    });

    this.broadcastEffect(p.islandId, {
      type: 'catch',
      x: p.x,
      y: p.y - 34,
      text: `${fish.name} (${weightKg}kg)`,
      color: fish.color,
    });

    const qNpc = isl.questNpc;
    if (fish.id === qNpc.questFishId && p.quests[isl.id]?.status === 'active') {
      const have = p.fishBag.filter((x) => x.fishId === qNpc.questFishId).length;
      if (have >= qNpc.questCount) {
        this.io.to(p.id).emit('toast', {
          text: `Quest Ready! Return to ${qNpc.name} with ${qNpc.questCount} ${fish.name}!`,
          kind: 'success',
        });
      }
    }

    this.sendPrivateState(p);
  }

  summonBoss(arena, isl, bx, by, summoner) {
    const bCfg = isl.boss;
    const spawnX = Math.max(WORLD.DOCK.x + WORLD.DOCK.width + bCfg.radius + 140, Math.min(WORLD.WIDTH - 140, bx + 120));
    const spawnY = Math.max(160, Math.min(WORLD.HEIGHT - 160, by));

    arena.boss = {
      id: bCfg.id,
      name: bCfg.name,
      title: bCfg.title,
      x: spawnX,
      y: spawnY,
      vx: 0,
      vy: 60,
      hp: bCfg.maxHp,
      maxHp: bCfg.maxHp,
      radius: bCfg.radius,
      speed: bCfg.speed,
      attackTimer: 1.5,
      minionTimer: 7.0,
      staggerTimer: 3.0, // Initial surprise window when hooked out of the deep!
      hookedBy: new Set(),
      color: bCfg.color,
      accentColor: bCfg.accentColor,
      hitFlash: 0,
      phaseAngle: 0,
    };

    // Release summoner's bobber into a quick stagger bonus or clear it so they can immediately shoot or re-hook
    summoner.fishing = null;

    this.broadcastEffect(isl.id, { type: 'boss_spawn', x: spawnX, y: spawnY, color: bCfg.accentColor });
    this.broadcastFeed(`BOSS SUMMONED! ${summoner.name} hooked the ${bCfg.name} at ${isl.name}!`, 'boss');
    for (const pl of this.players.values()) {
      if (pl.islandId === isl.id) {
        this.io.to(pl.id).emit('toast', {
          text: `${bCfg.name} erupted! Shoot with [2]/R-Click & hook with Rod [1] to stagger!`,
          kind: 'boss',
        });
      }
    }
  }

  updateArena(arena, islandPlayers, dt) {
    const isl = getIslandById(arena.id);
    const livingPlayers = islandPlayers.filter((p) => p.deadTimer <= 0);

    // Spawn ambient hostile sea creatures (up to 3 at a time)
    arena.minionSpawnTimer -= dt;
    if (arena.minionSpawnTimer <= 0) {
      arena.minionSpawnTimer = arena.boss ? 6.5 : 9.5;
      if (arena.minions.length < (arena.boss ? 4 : 2)) {
        const mCfg = isl.minion;
        arena.minions.push({
          id: uid('mob'),
          name: mCfg.name,
          x: WORLD.WIDTH - 90 - Math.random() * 240,
          y: 120 + Math.random() * (WORLD.HEIGHT - 240),
          hp: mCfg.hp,
          maxHp: mCfg.hp,
          speed: mCfg.speed,
          damage: mCfg.damage,
          goldReward: mCfg.goldReward,
          radius: mCfg.radius,
          color: mCfg.color,
          attackCooldown: 1.4,
          hitFlash: 0,
        });
      }
    }

    // Update minions
    for (let i = arena.minions.length - 1; i >= 0; i--) {
      const m = arena.minions[i];
      if (m.hitFlash > 0) m.hitFlash = Math.max(0, m.hitFlash - dt);
      if (m.attackCooldown > 0) m.attackCooldown -= dt;

      if (livingPlayers.length > 0) {
        let target = livingPlayers[0];
        let bestD = Infinity;
        for (const pl of livingPlayers) {
          const d = Math.hypot(pl.x - m.x, pl.y - m.y);
          if (d < bestD) {
            bestD = d;
            target = pl;
          }
        }
        const angle = Math.atan2(target.y - m.y, target.x - m.x);
        const desiredDist = 160;
        if (bestD > desiredDist) {
          const nx = m.x + Math.cos(angle) * m.speed * dt;
          const ny = m.y + Math.sin(angle) * m.speed * dt;
          if (nx > WORLD.WATER_MIN_X + 20) m.x = nx;
          m.y = Math.max(50, Math.min(WORLD.HEIGHT - 50, ny));
        } else if (m.attackCooldown <= 0) {
          // Spit water-dart toward player on the dock
          m.attackCooldown = 2.4;
          arena.bossProjectiles.push({
            id: uid('bproj'),
            x: m.x,
            y: m.y,
            vx: Math.cos(angle) * 290,
            vy: Math.sin(angle) * 290,
            radius: 7,
            damage: m.damage,
            color: m.color,
            life: 2.6,
          });
        }
      }
    }

    // Update Boss
    if (arena.boss) {
      const b = arena.boss;
      if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt);
      if (b.staggerTimer > 0) b.staggerTimer = Math.max(0, b.staggerTimer - dt);

      // Clean stale hookers
      for (const pid of [...b.hookedBy]) {
        const pl = this.players.get(pid);
        if (!pl || pl.islandId !== arena.id || !pl.fishing || pl.fishing.state !== 'boss_hooked') {
          b.hookedBy.delete(pid);
        }
      }

      const slowFactor = b.staggerTimer > 0 ? 0.35 : b.hookedBy.size > 0 ? 0.65 : 1.0;
      b.phaseAngle += dt * 1.15 * slowFactor;

      // Patrol menacingly in deep water east of the dock
      const anchorX = 1120 + Math.cos(b.phaseAngle * 0.8) * 190;
      const anchorY = 500 + Math.sin(b.phaseAngle * 1.2) * 310;
      const dx = anchorX - b.x;
      const dy = anchorY - b.y;
      const d = Math.hypot(dx, dy) || 1;
      b.x += (dx / d) * Math.min(d, b.speed * slowFactor * dt * 2.1);
      b.y += (dy / d) * Math.min(d, b.speed * slowFactor * dt * 2.1);
      b.x = Math.max(WORLD.DOCK.x + WORLD.DOCK.width + b.radius + 40, Math.min(WORLD.WIDTH - b.radius - 30, b.x));
      b.y = Math.max(b.radius + 35, Math.min(WORLD.HEIGHT - b.radius - 35, b.y));

      // Boss projectile attacks
      b.attackTimer -= dt * slowFactor;
      if (b.attackTimer <= 0 && livingPlayers.length > 0) {
        const bCfg = isl.boss;
        const enraged = b.hp < b.maxHp * 0.45;
        b.attackTimer = enraged ? bCfg.attackCooldown * 0.78 : bCfg.attackCooldown;
        const target = livingPlayers[Math.floor(Math.random() * livingPlayers.length)];
        const baseAngle = Math.atan2(target.y - b.y, target.x - b.x);
        const count = enraged ? bCfg.burstCount + 2 : bCfg.burstCount;
        const spreadArc = 0.65;
        for (let k = 0; k < count; k++) {
          const frac = count === 1 ? 0 : k / (count - 1) - 0.5;
          const a = baseAngle + frac * spreadArc;
          const spd = 270 + isl.id * 28;
          arena.bossProjectiles.push({
            id: uid('bproj'),
            x: b.x + Math.cos(a) * (b.radius * 0.7),
            y: b.y + Math.sin(a) * (b.radius * 0.7),
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            radius: 10 + isl.id,
            damage: bCfg.damage,
            color: bCfg.projectileColor,
            life: 3.4,
          });
        }
        this.broadcastEffect(arena.id, { type: 'boss_attack', x: b.x, y: b.y, color: bCfg.projectileColor });
      }
    }

    // Update Player Projectiles
    for (let i = arena.projectiles.length - 1; i >= 0; i--) {
      const pr = arena.projectiles[i];
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.life -= dt;

      if (pr.life <= 0 || pr.x < 0 || pr.x > WORLD.WIDTH || pr.y < 0 || pr.y > WORLD.HEIGHT) {
        if (pr.aoeRadius > 0 && pr.life <= 0) {
          this.triggerExplosion(arena, isl, pr);
        }
        arena.projectiles.splice(i, 1);
        continue;
      }

      const owner = this.players.get(pr.ownerId);
      let consumed = false;

      // Hit Boss
      if (arena.boss && !pr.hitIds.has(arena.boss.id)) {
        const d = Math.hypot(pr.x - arena.boss.x, pr.y - arena.boss.y);
        if (d <= arena.boss.radius + 10) {
          pr.hitIds.add(arena.boss.id);
          if (pr.aoeRadius > 0) {
            this.triggerExplosion(arena, isl, pr);
            consumed = true;
          } else {
            const mult = arena.boss.staggerTimer > 0 || arena.boss.hookedBy.size > 0 ? 1.5 : 1.0;
            this.damageBoss(arena, isl, Math.round(pr.damage * mult), owner, pr.isCrit || mult > 1);
            if (!pr.piercing) consumed = true;
          }
        }
      }

      // Hit Minions
      if (!consumed) {
        for (let mIdx = arena.minions.length - 1; mIdx >= 0; mIdx--) {
          const m = arena.minions[mIdx];
          if (pr.hitIds.has(m.id)) continue;
          const d = Math.hypot(pr.x - m.x, pr.y - m.y);
          if (d <= m.radius + 8) {
            pr.hitIds.add(m.id);
            if (pr.aoeRadius > 0) {
              this.triggerExplosion(arena, isl, pr);
              consumed = true;
              break;
            } else {
              this.damageMinion(arena, mIdx, pr.damage, owner, pr.isCrit);
              if (!pr.piercing) {
                consumed = true;
                break;
              }
            }
          }
        }
      }

      if (consumed) {
        arena.projectiles.splice(i, 1);
      }
    }

    // Update Boss/Minion Projectiles hitting Players
    for (let i = arena.bossProjectiles.length - 1; i >= 0; i--) {
      const bp = arena.bossProjectiles[i];
      bp.x += bp.vx * dt;
      bp.y += bp.vy * dt;
      bp.life -= dt;
      if (bp.life <= 0 || bp.x < 0 || bp.x > WORLD.WIDTH || bp.y < 0 || bp.y > WORLD.HEIGHT) {
        arena.bossProjectiles.splice(i, 1);
        continue;
      }
      for (const pl of livingPlayers) {
        if (pl.dashTimer > 0) continue; // Dash gives brief i-frames!
        const d = Math.hypot(bp.x - pl.x, bp.y - pl.y);
        if (d <= WORLD.PLAYER_RADIUS + bp.radius - 3) {
          pl.hp = Math.max(0, pl.hp - bp.damage);
          pl.outOfCombatTimer = 0;
          this.broadcastEffect(arena.id, { type: 'dmg', x: pl.x, y: pl.y - 24, amount: bp.damage, color: '#f43f5e', crit: false });
          if (pl.hp <= 0) {
            pl.deadTimer = 4.0;
            if (pl.fishing) this.handleCancelCast(pl.id);
            this.io.to(pl.id).emit('toast', { text: 'Knocked out! Respawning on the shore in 4s...', kind: 'error' });
            this.broadcastFeed(`${pl.name} was knocked out by a sea attack!`, 'warn');
          }
          this.sendPrivateState(pl);
          arena.bossProjectiles.splice(i, 1);
          break;
        }
      }
    }
  }

  triggerExplosion(arena, isl, pr) {
    const owner = this.players.get(pr.ownerId);
    this.broadcastEffect(arena.id, { type: 'explosion', x: pr.x, y: pr.y, radius: pr.aoeRadius });

    if (arena.boss) {
      const d = Math.hypot(pr.x - arena.boss.x, pr.y - arena.boss.y);
      if (d <= pr.aoeRadius + arena.boss.radius) {
        const mult = arena.boss.staggerTimer > 0 || arena.boss.hookedBy.size > 0 ? 1.5 : 1.0;
        this.damageBoss(arena, isl, Math.round(pr.damage * mult), owner, true);
      }
    }

    for (let mIdx = arena.minions.length - 1; mIdx >= 0; mIdx--) {
      const m = arena.minions[mIdx];
      const d = Math.hypot(pr.x - m.x, pr.y - m.y);
      if (d <= pr.aoeRadius + m.radius) {
        this.damageMinion(arena, mIdx, pr.damage, owner, true);
      }
    }
  }

  damageMinion(arena, mIdx, dmg, attacker, isCrit) {
    const m = arena.minions[mIdx];
    if (!m) return;
    m.hp -= dmg;
    m.hitFlash = 0.12;
    this.broadcastEffect(arena.id, {
      type: 'dmg',
      x: m.x + (Math.random() - 0.5) * 18,
      y: m.y - m.radius,
      amount: dmg,
      color: isCrit ? '#facc15' : '#ffffff',
      crit: isCrit,
    });
    if (m.hp <= 0) {
      arena.minions.splice(mIdx, 1);
      this.broadcastEffect(arena.id, { type: 'splash', x: m.x, y: m.y, big: true });
      if (attacker) {
        attacker.gold += m.goldReward;
        this.broadcastEffect(arena.id, { type: 'catch', x: m.x, y: m.y - 16, text: `+${m.goldReward}g`, color: '#facc15' });
        this.sendPrivateState(attacker);
      }
    }
  }

  damageBoss(arena, isl, dmg, attacker, isCrit) {
    const b = arena.boss;
    if (!b) return;
    b.hp = Math.max(0, b.hp - dmg);
    b.hitFlash = 0.12;
    this.broadcastEffect(arena.id, {
      type: 'dmg',
      x: b.x + (Math.random() - 0.5) * b.radius,
      y: b.y - b.radius * 0.8,
      amount: dmg,
      color: isCrit ? '#facc15' : '#f8fafc',
      crit: isCrit,
    });

    if (b.hp <= 0) {
      const bCfg = isl.boss;
      const bx = b.x;
      const by = b.y;
      arena.boss = null;
      arena.bossProjectiles = [];

      // Release anyone still hooked
      for (const pl of this.players.values()) {
        if (pl.islandId === arena.id && pl.fishing?.state === 'boss_hooked') {
          pl.fishing = null;
        }
      }

      const nextIslandId = Math.min(ISLANDS.length, isl.id + 1);
      this.roomUnlockedIsland = Math.max(this.roomUnlockedIsland, nextIslandId);

      // Reward all players on the island!
      for (const pl of this.players.values()) {
        pl.unlockedIsland = Math.max(pl.unlockedIsland, this.roomUnlockedIsland);
        if (pl.islandId === arena.id) {
          pl.gold += bCfg.bountyGold;
          if (!pl.defeatedBosses.includes(bCfg.id)) {
            pl.defeatedBosses.push(bCfg.id);
          }
          const nextIsl = isl.id < ISLANDS.length ? getIslandById(nextIslandId) : null;
          this.io.to(pl.id).emit('toast', {
            text: nextIsl
              ? `${bCfg.name} DEFEATED! +${bCfg.bountyGold}g & Unlocked ${nextIsl.name} (Press M)!`
              : `VICTORY! ${bCfg.name} DEFEATED! +${bCfg.bountyGold}g — You conquered all 5 islands!`,
            kind: 'victory',
          });
        }
        this.sendPrivateState(pl);
      }

      this.broadcastEffect(arena.id, { type: 'explosion', x: bx, y: by, radius: 190 });
      this.broadcastFeed(
        `VICTORY! ${bCfg.name} was slain at ${isl.name}! (+${bCfg.bountyGold}g bounty${isl.id < 5 ? ` & Island ${nextIslandId} Unlocked` : ' — ALL ISLANDS CONQUERED!'})`,
        'victory'
      );
    }
  }

  emitSnapshots() {
    // Squad roster across the whole room
    const squad = [...this.players.values()].map((p) => ({
      id: p.id,
      name: p.name,
      color: p.color,
      islandId: p.islandId,
      hp: Math.round(p.hp),
      maxHp: p.maxHp,
    }));

    // Group players by island to only send relevant entities per island
    const byIsland = new Map();
    for (const p of this.players.values()) {
      if (!byIsland.has(p.islandId)) byIsland.set(p.islandId, []);
      byIsland.get(p.islandId).push(p);
    }

    for (const [islandId, playersOnIsland] of byIsland.entries()) {
      const arena = this.islands.get(islandId);
      const snapshot = {
        islandId,
        squad,
        players: playersOnIsland.map((p) => ({
          id: p.id,
          name: p.name,
          color: p.color,
          x: Math.round(p.x),
          y: Math.round(p.y),
          aimAngle: Number(p.aimAngle.toFixed(2)),
          hp: Math.round(p.hp),
          maxHp: p.maxHp,
          deadTimer: Number(p.deadTimer.toFixed(1)),
          activeSlot: p.activeSlot,
          equippedWeapon: p.equippedWeapon,
          equippedRod: p.equippedRod,
          equippedLure: p.equippedLure,
          fishing: p.fishing
            ? {
                state: p.fishing.state,
                x: Math.round(p.fishing.x),
                y: Math.round(p.fishing.y),
                progress: Math.round(p.fishing.progress),
                tension: Math.round(p.fishing.tension),
                fishName: p.fishing.fish?.name || null,
              }
            : null,
        })),
        boss: arena.boss
          ? {
              id: arena.boss.id,
              name: arena.boss.name,
              title: arena.boss.title,
              x: Math.round(arena.boss.x),
              y: Math.round(arena.boss.y),
              hp: Math.round(arena.boss.hp),
              maxHp: arena.boss.maxHp,
              radius: arena.boss.radius,
              staggerTimer: Number(arena.boss.staggerTimer.toFixed(1)),
              hookedCount: arena.boss.hookedBy.size,
              color: arena.boss.color,
              accentColor: arena.boss.accentColor,
              hitFlash: arena.boss.hitFlash > 0,
              phaseAngle: Number(arena.boss.phaseAngle.toFixed(2)),
            }
          : null,
        minions: arena.minions.map((m) => ({
          id: m.id,
          name: m.name,
          x: Math.round(m.x),
          y: Math.round(m.y),
          hp: Math.round(m.hp),
          maxHp: m.maxHp,
          radius: m.radius,
          color: m.color,
          hitFlash: m.hitFlash > 0,
        })),
        projectiles: arena.projectiles.map((pr) => ({
          id: pr.id,
          x: Math.round(pr.x),
          y: Math.round(pr.y),
          vx: Math.round(pr.vx),
          vy: Math.round(pr.vy),
          color: pr.color,
          aoe: pr.aoeRadius > 0,
        })),
        bossProjectiles: arena.bossProjectiles.map((bp) => ({
          id: bp.id,
          x: Math.round(bp.x),
          y: Math.round(bp.y),
          radius: bp.radius,
          color: bp.color,
        })),
      };

      for (const pl of playersOnIsland) {
        this.io.to(pl.id).emit('snapshot', snapshot);
      }
    }
  }
}
