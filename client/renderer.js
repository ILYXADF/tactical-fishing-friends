import { WORLD, getIslandById, getRodById, getWeaponById, getEffectiveRodStats } from '../shared/gameData.js';

export class GameRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.camX = 0;
    this.camY = 0;
    this.shake = 0;
    this.time = 0;
    this.particles = [];
    this.floatingTexts = [];
    this.weatherDots = Array.from({ length: 55 }, () => ({
      x: Math.random() * WORLD.WIDTH,
      y: Math.random() * WORLD.HEIGHT,
      speed: 20 + Math.random() * 45,
      size: 1.5 + Math.random() * 2.5,
      phase: Math.random() * Math.PI * 2,
    }));
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.viewW = window.innerWidth;
    this.viewH = window.innerHeight;
    this.canvas.width = Math.floor(this.viewW * dpr);
    this.canvas.height = Math.floor(this.viewH * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  screenToWorld(sx, sy) {
    return {
      x: sx + this.camX,
      y: sy + this.camY,
    };
  }

  addShake(amount) {
    this.shake = Math.min(18, this.shake + amount);
  }

  spawnEffect(fx) {
    if (fx.type === 'splash') {
      const count = fx.big ? 22 : 10;
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = (fx.big ? 90 : 45) + Math.random() * 80;
        this.particles.push({
          x: fx.x,
          y: fx.y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          life: 0.45 + Math.random() * 0.25,
          maxLife: 0.7,
          size: fx.big ? 5 : 3,
          color: '#e0f2fe',
        });
      }
      this.particles.push({
        kind: 'ring',
        x: fx.x,
        y: fx.y,
        r: 6,
        maxR: fx.big ? 62 : 34,
        life: 0.55,
        maxLife: 0.55,
        color: 'rgba(224,242,254,0.8)',
      });
    } else if (fx.type === 'shoot') {
      if (fx.weaponId === 'rocket_launcher' || fx.weaponId === 'sniper' || fx.weaponId === 'shotgun') {
        this.addShake(fx.weaponId === 'rocket_launcher' ? 6 : 3);
      }
      for (let i = 0; i < 6; i++) {
        const a = fx.angle + (Math.random() - 0.5) * 0.6;
        const spd = 80 + Math.random() * 140;
        this.particles.push({
          x: fx.x,
          y: fx.y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          life: 0.16,
          maxLife: 0.16,
          size: 3.5,
          color: fx.color || '#fde047',
        });
      }
    } else if (fx.type === 'explosion') {
      this.addShake(14);
      this.particles.push({
        kind: 'ring',
        x: fx.x,
        y: fx.y,
        r: 12,
        maxR: fx.radius || 140,
        life: 0.45,
        maxLife: 0.45,
        color: '#fb923c',
      });
      for (let i = 0; i < 34; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 60 + Math.random() * 240;
        this.particles.push({
          x: fx.x,
          y: fx.y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          life: 0.5 + Math.random() * 0.35,
          maxLife: 0.85,
          size: 4 + Math.random() * 6,
          color: i % 2 === 0 ? '#f97316' : '#facc15',
        });
      }
    } else if (fx.type === 'boss_spawn') {
      this.addShake(15);
      this.particles.push({
        kind: 'ring',
        x: fx.x,
        y: fx.y,
        r: 18,
        maxR: 180,
        life: 0.8,
        maxLife: 0.8,
        color: fx.color || '#facc15',
      });
    } else if (fx.type === 'dmg') {
      this.floatingTexts.push({
        x: fx.x,
        y: fx.y,
        vy: -55,
        text: fx.crit ? `${fx.amount}!` : `${fx.amount}`,
        color: fx.color || '#ffffff',
        scale: fx.crit ? 1.3 : 1.0,
        life: 0.85,
        maxLife: 0.85,
      });
    } else if (fx.type === 'catch') {
      this.floatingTexts.push({
        x: fx.x,
        y: fx.y,
        vy: -42,
        text: fx.text,
        color: fx.color || '#facc15',
        scale: 1.15,
        life: 1.4,
        maxLife: 1.4,
      });
    } else if (fx.type === 'dash') {
      this.particles.push({
        kind: 'ring',
        x: fx.x,
        y: fx.y,
        r: 10,
        maxR: 38,
        life: 0.25,
        maxLife: 0.25,
        color: fx.color || '#38bdf8',
      });
    }
  }

  render(dt, state) {
    this.time += dt;
    const { snapshot, playerState, localId, chargeState, mouseWorld } = state;
    const islandId = snapshot?.islandId || playerState?.islandId || 1;
    const island = getIslandById(islandId);
    const localPlayer = snapshot?.players?.find((p) => p.id === localId);

    // Camera follow
    const focusX = localPlayer ? localPlayer.x + 150 : 600;
    const focusY = localPlayer ? localPlayer.y : 500;
    const targetCamX = Math.max(0, Math.min(WORLD.WIDTH - this.viewW, focusX - this.viewW / 2));
    const targetCamY = Math.max(0, Math.min(WORLD.HEIGHT - this.viewH, focusY - this.viewH / 2));
    this.camX += (targetCamX - this.camX) * Math.min(1, dt * 7);
    this.camY += (targetCamY - this.camY) * Math.min(1, dt * 7);
    if (WORLD.WIDTH < this.viewW) this.camX = -(this.viewW - WORLD.WIDTH) / 2;
    if (WORLD.HEIGHT < this.viewH) this.camY = -(this.viewH - WORLD.HEIGHT) / 2;

    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 28);
    const sx = this.shake > 0 ? (Math.random() - 0.5) * this.shake : 0;
    const sy = this.shake > 0 ? (Math.random() - 0.5) * this.shake : 0;

    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = island.theme.waterDeep;
    ctx.fillRect(0, 0, this.viewW, this.viewH);
    ctx.translate(-Math.round(this.camX + sx), -Math.round(this.camY + sy));

    // 1. Water & animated wave lines
    this.drawWater(ctx, island);

    // 2. Island biome props in water (corals / lily pads / icebergs / magma vents)
    this.drawWaterDecor(ctx, island);

    // 3. Land & Shoreline & Piers
    this.drawLandAndDocks(ctx, island);

    // 4. NPCs & Boat Sign
    this.drawNpcs(ctx, island, playerState);

    // 5. Cast preview arc (if local player is charging a cast)
    if (localPlayer && chargeState.charging && playerState) {
      this.drawCastPreview(ctx, localPlayer, playerState, chargeState.power, mouseWorld);
    }

    // 6. Minions & Boss
    if (snapshot) {
      for (const m of snapshot.minions || []) {
        this.drawMinion(ctx, m);
      }
      if (snapshot.boss) {
        this.drawBoss(ctx, snapshot.boss, island.id);
      }
    }

    // 7. Players & Fishing Lines / Bobbers
    if (snapshot) {
      for (const p of snapshot.players || []) {
        if (p.fishing) this.drawFishingLine(ctx, p);
      }
      for (const p of snapshot.players || []) {
        this.drawPlayer(ctx, p, p.id === localId);
      }

      // 8. Projectiles
      for (const pr of snapshot.projectiles || []) {
        this.drawProjectile(ctx, pr);
      }
      for (const bp of snapshot.bossProjectiles || []) {
        this.drawBossProjectile(ctx, bp);
      }
    }

    // 9. Particles & Weather & Floating Damage/Catch Numbers
    this.updateAndDrawParticles(ctx, dt);
    this.drawWeather(ctx, island, dt);
    this.updateAndDrawFloatingTexts(ctx, dt);

    ctx.restore();
  }

  drawWater(ctx, island) {
    const grad = ctx.createLinearGradient(WORLD.WATER_MIN_X, 0, WORLD.WIDTH, 0);
    grad.addColorStop(0, island.theme.waterShallow);
    grad.addColorStop(0.55, island.theme.waterDeep);
    grad.addColorStop(1, '#020617');
    ctx.fillStyle = grad;
    ctx.fillRect(WORLD.LAND_RIGHT_X - 40, 0, WORLD.WIDTH - WORLD.LAND_RIGHT_X + 40, WORLD.HEIGHT);

    // Deep-water boss zone marker
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.setLineDash([12, 12]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(860, 40);
    ctx.lineTo(860, WORLD.HEIGHT - 40);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.font = '700 12px "Chakra Petch", sans-serif';
    ctx.fillText('DEEP WATER / BOSS ZONE', 876, 56);
    ctx.restore();

    // Animated wave crests
    ctx.strokeStyle = island.theme.waterHighlight;
    ctx.lineWidth = 2;
    for (let row = 0; row < 14; row++) {
      const y = 55 + row * 70;
      for (let col = 0; col < 6; col++) {
        const x = 490 + col * 195 + Math.sin(this.time * 1.4 + row + col) * 18;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + 28, y - 6, x + 56, y);
        ctx.stroke();
      }
    }
  }

  drawWaterDecor(ctx, island) {
    if (island.id === 2) {
      // Glowing Coral Reefs
      const spots = [[610, 210, '#f472b6'], [790, 820, '#fb923c'], [1040, 230, '#2dd4bf'], [1260, 770, '#e879f9']];
      for (const [x, y, c] of spots) {
        ctx.save();
        ctx.globalAlpha = 0.32;
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.arc(x, y, 36, 0, Math.PI * 2);
        ctx.arc(x + 24, y + 10, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else if (island.id === 3) {
      // Lily Pads
      const pads = [[560, 220, 24], [650, 300, 18], [580, 860, 28], [760, 170, 22], [810, 790, 24]];
      for (const [x, y, r] of pads) {
        ctx.save();
        ctx.fillStyle = '#4d7c0f';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.arc(x, y, r, 0.25, Math.PI * 2 - 0.25);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    } else if (island.id === 4) {
      // Floating Icebergs
      const bergs = [[640, 180, 48], [940, 840, 56], [1220, 180, 44]];
      for (const [x, y, r] of bergs) {
        const bob = Math.sin(this.time * 1.1 + x) * 4;
        ctx.save();
        ctx.fillStyle = 'rgba(224,242,254,0.72)';
        ctx.beginPath();
        ctx.moveTo(x - r, y + bob);
        ctx.lineTo(x - r * 0.4, y - r * 0.7 + bob);
        ctx.lineTo(x + r * 0.6, y - r * 0.45 + bob);
        ctx.lineTo(x + r, y + r * 0.25 + bob);
        ctx.lineTo(x + r * 0.2, y + r * 0.65 + bob);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    } else if (island.id === 5) {
      // Boiling Lava Vents
      const vents = [[680, 210], [820, 820], [1180, 220], [1340, 790]];
      for (const [x, y] of vents) {
        const pulse = 0.55 + Math.sin(this.time * 3.5 + x) * 0.25;
        ctx.save();
        const g = ctx.createRadialGradient(x, y, 4, x, y, 46);
        g.addColorStop(0, `rgba(251,146,60,${pulse})`);
        g.addColorStop(1, 'rgba(251,146,60,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, 46, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  drawLandAndDocks(ctx, island) {
    const t = island.theme;
    // Shoreline foam edge
    ctx.fillStyle = t.shore;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(WORLD.LAND_RIGHT_X + 18, 0);
    for (let y = 0; y <= WORLD.HEIGHT; y += 50) {
      const wave = Math.sin(y * 0.02 + this.time * 1.6) * 8;
      ctx.lineTo(WORLD.LAND_RIGHT_X + 14 + wave, y);
    }
    ctx.lineTo(0, WORLD.HEIGHT);
    ctx.closePath();
    ctx.fill();

    // Main land gradient
    const landGrad = ctx.createLinearGradient(0, 0, WORLD.LAND_RIGHT_X, WORLD.HEIGHT);
    landGrad.addColorStop(0, t.landTop);
    landGrad.addColorStop(1, t.landBottom);
    ctx.fillStyle = landGrad;
    ctx.fillRect(0, 0, WORLD.LAND_RIGHT_X - 4, WORLD.HEIGHT);

    // Terrain accents (grass patch / lava cracks / snow drifts)
    ctx.fillStyle = t.grass;
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.ellipse(110, 200, 120, 160, 0.2, 0, Math.PI * 2);
    ctx.ellipse(90, 820, 130, 150, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Trees / biome rocks along left border
    const propCoords = [[75, 110], [115, 220], [65, 480], [90, 850], [170, 910]];
    for (const [px, py] of propCoords) {
      if (island.id === 5) {
        // Obsidian spikes with glowing core
        ctx.fillStyle = '#0c0a09';
        ctx.beginPath();
        ctx.arc(px, py, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ea580c';
        ctx.beginPath();
        ctx.arc(px, py, 7, 0, Math.PI * 2);
        ctx.fill();
      } else if (island.id === 4) {
        // Snowy pine
        ctx.fillStyle = '#0f766e';
        ctx.beginPath();
        ctx.arc(px, py, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.arc(px - 4, py - 4, 15, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Lush foliage / palm canopy
        ctx.fillStyle = island.id === 3 ? '#365314' : '#15803d';
        ctx.beginPath();
        ctx.arc(px, py, 28, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = island.id === 3 ? '#4d7c0f' : '#22c55e';
        ctx.beginPath();
        ctx.arc(px - 6, py - 6, 16, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Draw Main Dock & Side Dock
    this.drawDockRect(ctx, WORLD.DOCK, t.dock, t.dockPlank);
    this.drawDockRect(ctx, WORLD.SIDE_DOCK, t.dock, t.dockPlank);

    // Travel Boat moored at Side Dock
    const bx = WORLD.SIDE_DOCK.x + WORLD.SIDE_DOCK.width + 42;
    const by = WORLD.SIDE_DOCK.y + WORLD.SIDE_DOCK.height / 2 + Math.sin(this.time * 2) * 3;
    ctx.save();
    ctx.translate(bx, by);
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-36, -16);
    ctx.lineTo(18, -16);
    ctx.quadraticCurveTo(44, 0, 18, 16);
    ctx.lineTo(-36, 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = island.theme.accent;
    ctx.fillRect(-20, -10, 26, 20);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 11px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TRAVEL BOAT [M]', 0, -24);
    ctx.restore();
  }

  drawDockRect(ctx, rect, baseColor, plankColor) {
    // Drop shadow in water
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(rect.x + 6, rect.y + 8, rect.width, rect.height);

    ctx.fillStyle = baseColor;
    ctx.fillRect(rect.x, rect.y, rect.width, rect.height);

    // Planks
    ctx.strokeStyle = plankColor;
    ctx.lineWidth = 2;
    for (let x = rect.x + 18; x < rect.x + rect.width; x += 18) {
      ctx.beginPath();
      ctx.moveTo(x, rect.y);
      ctx.lineTo(x, rect.y + rect.height);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 3;
    ctx.strokeRect(rect.x, rect.y, rect.width, rect.height);

    // Corner pilings
    ctx.fillStyle = '#1e293b';
    const corners = [
      [rect.x + 8, rect.y + 8],
      [rect.x + rect.width - 8, rect.y + 8],
      [rect.x + 8, rect.y + rect.height - 8],
      [rect.x + rect.width - 8, rect.y + rect.height - 8],
    ];
    for (const [cx, cy] of corners) {
      ctx.beginPath();
      ctx.arc(cx, cy, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawNpcs(ctx, island, playerState) {
    const q = island.questNpc;
    const s = island.shopNpc;
    const qStatus = playerState?.quests?.[island.id]?.status || 'not_started';
    const questCountHave = (playerState?.fishBag || []).filter((f) => f.fishId === q.questFishId).length;
    const readyToTurnIn = qStatus === 'active' && questCountHave >= q.questCount;

    // Quest NPC Hut Pad
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
    ctx.beginPath();
    ctx.arc(q.x, q.y, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = q.color;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Quest NPC Character
    ctx.fillStyle = q.color;
    ctx.beginPath();
    ctx.arc(q.x, q.y, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Captain hat brim
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(q.x - 14, q.y - 22, 28, 8);

    // Floating quest badge
    const bounce = Math.sin(this.time * 4) * 4;
    if (qStatus !== 'completed') {
      ctx.fillStyle = readyToTurnIn ? '#4ade80' : '#facc15';
      ctx.font = '800 22px "Chakra Petch", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(readyToTurnIn ? '?' : '!', q.x, q.y - 34 + bounce);
    } else {
      ctx.fillStyle = '#38bdf8';
      ctx.font = '700 13px "Chakra Petch", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('BOSS LURE UNLOCKED', q.x, q.y - 32);
    }

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 13px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(q.name, q.x, q.y + 38);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 11px Inter, sans-serif';
    ctx.fillText('QUEST NPC [E]', q.x, q.y + 52);
    ctx.restore();

    // Shop NPC Stand
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.fillRect(s.x - 48, s.y - 36, 96, 72);
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(s.x - 48, s.y - 36, 96, 72);

    // Striped canopy
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 === 0 ? s.color : '#0f172a';
      ctx.fillRect(s.x - 48 + i * 16, s.y - 44, 16, 12);
    }

    // Shopkeeper
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#facc15';
    ctx.font = '700 13px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(s.name, s.x, s.y + 52);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 11px Inter, sans-serif';
    ctx.fillText('SHOP & UPGRADES [E / B]', s.x, s.y + 66);
    ctx.restore();
  }

  drawCastPreview(ctx, player, playerState, power, mouseWorld) {
    const rodStats = getEffectiveRodStats(playerState.equippedRod, playerState.rodUpgrades);
    const angle = Math.atan2(mouseWorld.y - player.y, mouseWorld.x - player.x);
    const dist = Math.min(rodStats.castDistance, Math.max(85, rodStats.castDistance * power));
    const tx = player.x + Math.cos(angle) * dist;
    const ty = player.y + Math.sin(angle) * dist;

    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.7)';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(player.x, player.y);
    ctx.lineTo(tx, ty);
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(tx, ty, 14 + power * 6, 0, Math.PI * 2);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  }

  drawFishingLine(ctx, p) {
    const f = p.fishing;
    const tipX = p.x + Math.cos(p.aimAngle) * 34;
    const tipY = p.y + Math.sin(p.aimAngle) * 34;
    const midX = (tipX + f.x) / 2;
    const midY = (tipY + f.y) / 2 - (f.state === 'waiting' ? 18 : 6);

    ctx.save();
    const tensionRatio = (f.tension || 0) / 100;
    ctx.strokeStyle =
      f.state === 'boss_hooked'
        ? '#facc15'
        : tensionRatio > 0.72
        ? '#f43f5e'
        : tensionRatio > 0.45
        ? '#fb923c'
        : 'rgba(241, 245, 249, 0.85)';
    ctx.lineWidth = f.state === 'boss_hooked' ? 2.5 : 1.6;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.quadraticCurveTo(midX, midY, f.x, f.y);
    ctx.stroke();

    // Water ripple around bobber
    const ripple = (this.time * 28) % 24;
    ctx.strokeStyle = f.state === 'biting' ? 'rgba(250, 204, 21, 0.85)' : 'rgba(224, 242, 254, 0.45)';
    ctx.lineWidth = f.state === 'biting' ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.arc(f.x, f.y, 6 + ripple, 0, Math.PI * 2);
    ctx.stroke();

    // Bobber
    if (f.state !== 'boss_hooked') {
      const dip = f.state === 'biting' ? Math.sin(this.time * 26) * 4 : Math.sin(this.time * 3) * 2;
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(f.x, f.y + dip, 6, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(f.x, f.y + dip, 6, 0, Math.PI);
      ctx.fill();

      if (f.state === 'biting') {
        ctx.fillStyle = '#facc15';
        ctx.font = '800 18px "Chakra Petch", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('! BITE !', f.x, f.y - 18);
      }
    }
    ctx.restore();
  }

  drawPlayer(ctx, p, isLocal) {
    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.deadTimer > 0) ctx.globalAlpha = 0.42;

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath();
    ctx.ellipse(0, 14, 17, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Local highlight ring
    if (isLocal) {
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, WORLD.PLAYER_RADIUS + 5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Body
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(0, 0, WORLD.PLAYER_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Tactical angler bucket hat / visor
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(0, -2, 10, 0, Math.PI * 2);
    ctx.fill();

    // Aimed Tool (Fishing Rod or Firearm)
    ctx.save();
    ctx.rotate(p.aimAngle);
    if (p.activeSlot === 'rod') {
      const rod = getRodById(p.equippedRod);
      ctx.strokeStyle = rod.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(10, 4);
      ctx.lineTo(38, 4);
      ctx.stroke();
      // Reel spool
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.arc(16, 7, 3.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const w = getWeaponById(p.equippedWeapon);
      ctx.fillStyle = '#1e293b';
      if (w.id === 'rocket_launcher') {
        ctx.fillStyle = '#3f6212';
        ctx.fillRect(4, -5, 32, 10);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(32, -6, 6, 12);
      } else if (w.id === 'sniper') {
        ctx.fillRect(8, -2.5, 34, 5);
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(14, -6, 10, 3);
      } else if (w.id === 'assault_rifle') {
        ctx.fillRect(8, -3.5, 26, 7);
      } else if (w.id === 'shotgun') {
        ctx.fillStyle = '#78350f';
        ctx.fillRect(8, -3, 24, 6);
      } else {
        ctx.fillRect(10, -2.5, 16, 5);
      }
    }
    ctx.restore();

    // Nameplate & HP bar
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 12px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(p.name, 0, -26);

    if (p.hp < p.maxHp && p.deadTimer <= 0) {
      ctx.fillStyle = 'rgba(15,23,42,0.8)';
      ctx.fillRect(-20, -22, 40, 5);
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(-20, -22, 40 * (p.hp / p.maxHp), 5);
    }
    if (p.deadTimer > 0) {
      ctx.fillStyle = '#f43f5e';
      ctx.font = '700 12px "Chakra Petch", sans-serif';
      ctx.fillText(`KO ${p.deadTimer}s`, 0, 32);
    }
    ctx.restore();
  }

  drawMinion(ctx, m) {
    ctx.save();
    ctx.translate(m.x, m.y);
    const wiggle = Math.sin(this.time * 8 + m.x * 0.05) * 0.25;
    ctx.rotate(wiggle);

    // Tail fin
    ctx.fillStyle = m.hitFlash ? '#ffffff' : m.color;
    ctx.beginPath();
    ctx.moveTo(m.radius - 2, 0);
    ctx.lineTo(m.radius + 14, -10);
    ctx.lineTo(m.radius + 14, 10);
    ctx.closePath();
    ctx.fill();

    // Body
    ctx.beginPath();
    ctx.ellipse(0, 0, m.radius, m.radius * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Angry Eye
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(-m.radius * 0.45, -4, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-m.radius * 0.5, -4, 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(-wiggle);
    // HP Bar
    ctx.fillStyle = 'rgba(15,23,42,0.78)';
    ctx.fillRect(-22, -m.radius - 12, 44, 5);
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(-22, -m.radius - 12, 44 * Math.max(0, m.hp / m.maxHp), 5);
    ctx.restore();
  }

  drawBoss(ctx, b, islandId) {
    ctx.save();
    ctx.translate(b.x, b.y);
    const swim = Math.sin(this.time * 4.5) * 0.14;

    // Water disturbance wake
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, b.radius + 12 + Math.sin(this.time * 6) * 5, 0, Math.PI * 2);
    ctx.stroke();

    // Stagger / Hooked Weakened Aura
    if (b.staggerTimer > 0 || b.hookedCount > 0) {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 4;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.arc(0, 0, b.radius + 22, this.time * 2, this.time * 2 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.rotate(swim);
    const mainColor = b.hitFlash ? '#ffffff' : b.color;
    const accColor = b.hitFlash ? '#fde047' : b.accentColor;

    // Serpentine tail segments for Magma Leviathan (Island 5)
    if (islandId === 5) {
      for (let seg = 3; seg >= 1; seg--) {
        const sx = seg * 38;
        const sy = Math.sin(this.time * 6 + seg) * 18;
        ctx.fillStyle = seg % 2 === 0 ? mainColor : '#7f1d1d';
        ctx.beginPath();
        ctx.arc(sx, sy, b.radius * (0.72 - seg * 0.14), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Massive Tail Fin
    ctx.fillStyle = accColor;
    ctx.beginPath();
    ctx.moveTo(b.radius * 0.75, 0);
    ctx.lineTo(b.radius * 1.48, -b.radius * 0.65);
    ctx.lineTo(b.radius * 1.25, 0);
    ctx.lineTo(b.radius * 1.48, b.radius * 0.65);
    ctx.closePath();
    ctx.fill();

    // Dorsal Spikes / Fins
    ctx.fillStyle = accColor;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 22 - 10, -b.radius * 0.62);
      ctx.lineTo(i * 22, -b.radius * 1.05);
      ctx.lineTo(i * 22 + 12, -b.radius * 0.62);
      ctx.closePath();
      ctx.fill();
    }

    // Boss Main Body
    ctx.fillStyle = mainColor;
    ctx.beginPath();
    ctx.ellipse(0, 0, b.radius * 1.08, b.radius * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Armored stripes / Catfish whiskers / Ice plates
    if (islandId === 2 || islandId === 4) {
      ctx.strokeStyle = accColor;
      ctx.lineWidth = 4;
      for (let x = -25; x <= 25; x += 25) {
        ctx.beginPath();
        ctx.moveTo(x, -b.radius * 0.45);
        ctx.lineTo(x + 12, b.radius * 0.45);
        ctx.stroke();
      }
    }
    if (islandId === 3) {
      // Mutant Catfish whiskers
      ctx.strokeStyle = '#bef264';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-b.radius * 0.85, -10);
      ctx.quadraticCurveTo(-b.radius * 1.35, -30, -b.radius * 1.5, -18);
      ctx.moveTo(-b.radius * 0.85, 10);
      ctx.quadraticCurveTo(-b.radius * 1.35, 30, -b.radius * 1.5, 18);
      ctx.stroke();
    }

    // Chomp Jaws
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(-b.radius * 0.92, -12);
    ctx.lineTo(-b.radius * 0.74, -4);
    ctx.lineTo(-b.radius * 0.9, 2);
    ctx.lineTo(-b.radius * 0.74, 10);
    ctx.lineTo(-b.radius * 0.92, 16);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Glowing Eye
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(-b.radius * 0.48, -b.radius * 0.22, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(-b.radius * 0.52, -b.radius * 0.22, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(-swim);

    if (b.staggerTimer > 0) {
      ctx.fillStyle = '#facc15';
      ctx.font = '800 15px "Chakra Petch", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`STAGGERED +50% DMG (${b.staggerTimer}s)`, 0, -b.radius - 20);
    } else if (b.hookedCount > 0) {
      ctx.fillStyle = '#38bdf8';
      ctx.font = '800 14px "Chakra Petch", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`HOOKED BY ${b.hookedCount} ANGLER(S)!`, 0, -b.radius - 20);
    }

    ctx.restore();
  }

  drawProjectile(ctx, pr) {
    ctx.save();
    const angle = Math.atan2(pr.vy, pr.vx);
    ctx.translate(pr.x, pr.y);
    ctx.rotate(angle);
    if (pr.aoe) {
      // Rocket warhead
      ctx.fillStyle = '#f43f5e';
      ctx.fillRect(-10, -4, 18, 8);
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(-11, 0, 5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = pr.color || '#fde047';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-12, 0);
      ctx.lineTo(6, 0);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawBossProjectile(ctx, bp) {
    ctx.save();
    ctx.fillStyle = bp.color || '#38bdf8';
    ctx.beginPath();
    ctx.arc(bp.x, bp.y, bp.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  updateAndDrawParticles(ctx, dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (pt.kind === 'ring') {
        const progress = 1 - alpha;
        const r = pt.r + (pt.maxR - pt.r) * progress;
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 3 * alpha;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= 0.94;
        pt.vy *= 0.94;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  drawWeather(ctx, island, dt) {
    const w = island.theme.weather;
    if (w === 'sun') return;
    ctx.save();
    for (const d of this.weatherDots) {
      if (w === 'snow') {
        d.y = (d.y + d.speed * dt) % WORLD.HEIGHT;
        d.x = (d.x + Math.sin(this.time + d.phase) * 16 * dt + WORLD.WIDTH) % WORLD.WIDTH;
        ctx.fillStyle = 'rgba(248, 250, 252, 0.7)';
      } else if (w === 'embers') {
        d.y = (d.y - d.speed * 1.1 * dt + WORLD.HEIGHT) % WORLD.HEIGHT;
        d.x = (d.x + Math.sin(this.time * 2 + d.phase) * 24 * dt + WORLD.WIDTH) % WORLD.WIDTH;
        ctx.fillStyle = 'rgba(251, 146, 60, 0.8)';
      } else if (w === 'fireflies') {
        d.x = (d.x + Math.cos(this.time + d.phase) * 20 * dt + WORLD.WIDTH) % WORLD.WIDTH;
        d.y = (d.y + Math.sin(this.time * 1.2 + d.phase) * 20 * dt + WORLD.HEIGHT) % WORLD.HEIGHT;
        ctx.fillStyle = `rgba(190, 242, 100, ${0.4 + Math.sin(this.time * 4 + d.phase) * 0.4})`;
      } else {
        d.y = (d.y - d.speed * 0.5 * dt + WORLD.HEIGHT) % WORLD.HEIGHT;
        ctx.fillStyle = 'rgba(186, 230, 253, 0.35)';
      }
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  updateAndDrawFloatingTexts(ctx, dt) {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      if (ft.life <= 0) {
        this.floatingTexts.splice(i, 1);
        continue;
      }
      ft.y += ft.vy * dt;
      ctx.save();
      ctx.globalAlpha = Math.min(1, ft.life / (ft.maxLife * 0.5));
      ctx.font = `800 ${Math.round(16 * ft.scale)}px "Chakra Petch", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#0f172a';
      ctx.fillText(ft.text, ft.x + 1.5, ft.y + 1.5);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }
}
