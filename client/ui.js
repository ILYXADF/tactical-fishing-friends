import {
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
} from '../shared/gameData.js';
import { sfx } from './audio.js';

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class GameUI {
  constructor({ socket, getState, onSelectSlot }) {
    this.socket = socket;
    this.getState = getState;
    this.onSelectSlot = onSelectSlot;
    this.activeModal = null; // 'inventory' | 'shop' | 'quests' | 'map' | null
    this.shopTab = 'weapons';

    this.bindStaticButtons();
  }

  bindStaticButtons() {
    document.getElementById('btn-inventory').addEventListener('click', () => this.toggleModal('inventory'));
    document.getElementById('btn-shop').addEventListener('click', () => this.toggleModal('shop'));
    document.getElementById('btn-quests').addEventListener('click', () => this.toggleModal('quests'));
    document.getElementById('btn-map').addEventListener('click', () => this.toggleModal('map'));
    document.getElementById('btn-quick-fish-hint').addEventListener('click', () => this.toggleModal('inventory'));

    document.getElementById('slot-rod').addEventListener('click', () => this.onSelectSlot('rod'));
    document.getElementById('slot-weapon').addEventListener('click', () => this.onSelectSlot('weapon'));

    document.getElementById('modal-close').addEventListener('click', () => this.closeModal());
    document.getElementById('modal-backdrop').addEventListener('click', (e) => {
      if (e.target.id === 'modal-backdrop') this.closeModal();
    });

    const muteBtn = document.getElementById('btn-mute');
    muteBtn.addEventListener('click', () => {
      const muted = sfx.toggleMute();
      muteBtn.innerHTML = muted ? '&#128263;' : '&#128266;';
    });

    document.getElementById('hud-room-pill').addEventListener('click', () => {
      const url = window.location.href;
      navigator.clipboard?.writeText(url).catch(() => {});
      this.showToast(`Copied invite link for room ${this.getState().roomCode}!`, 'success');
    });

    document.getElementById('chat-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const input = document.getElementById('chat-input');
      const text = input.value.trim();
      if (text) {
        this.socket.emit('chat', { text });
        input.value = '';
      }
      input.blur();
    });

    // Event delegation inside modal
    document.getElementById('modal-content').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const action = btn.dataset.action;
      if (action === 'shop_tab') {
        this.shopTab = btn.dataset.tab;
        this.renderModal();
        return;
      }
      if (action === 'quest_accept') {
        this.socket.emit('questAction', { action: 'accept' });
        return;
      }
      if (action === 'quest_turn_in') {
        this.socket.emit('questAction', { action: 'turn_in' });
        return;
      }
      if (action === 'travel') {
        this.socket.emit('travel', { islandId: Number(btn.dataset.islandId) });
        this.closeModal();
        return;
      }
      if (
        [
          'sell_fish',
          'sell_all_non_quest',
          'sell_all',
          'buy_weapon',
          'equip_weapon',
          'buy_rod',
          'equip_rod',
          'upgrade_rod',
          'buy_lure',
          'equip_lure',
        ].includes(action)
      ) {
        this.socket.emit('shopAction', {
          action,
          itemId: btn.dataset.id,
          statKey: btn.dataset.stat,
        });
      }
    });
  }

  isModalOpen() {
    return this.activeModal !== null;
  }

  toggleModal(kind) {
    if (this.activeModal === kind) {
      this.closeModal();
    } else {
      this.openModal(kind);
    }
  }

  openModal(kind) {
    this.activeModal = kind;
    document.getElementById('modal-backdrop').classList.remove('hidden');
    this.renderModal();
  }

  closeModal() {
    this.activeModal = null;
    document.getElementById('modal-backdrop').classList.add('hidden');
  }

  refreshOpenModal() {
    if (this.activeModal) this.renderModal();
  }

  setInteractPrompt(near) {
    const el = document.getElementById('interact-prompt');
    if (!near) {
      el.classList.add('hidden');
      return;
    }
    el.classList.remove('hidden');
    el.innerHTML = `Press <kbd>E</kbd> &mdash; ${esc(near.label)}`;
  }

  showToast(text, kind = 'info') {
    const container = document.getElementById('toast-container');
    const div = document.createElement('div');
    div.className = `toast toast-${kind}`;
    div.textContent = text;
    container.appendChild(div);
    setTimeout(() => {
      div.classList.add('fade-out');
      setTimeout(() => div.remove(), 350);
    }, 3600);
  }

  appendFeed(msg) {
    const feed = document.getElementById('event-feed');
    const row = document.createElement('div');
    row.className = `feed-item feed-${msg.kind || 'info'}`;
    row.textContent = msg.text;
    feed.appendChild(row);
    while (feed.children.length > 35) {
      feed.removeChild(feed.firstChild);
    }
    feed.scrollTop = feed.scrollHeight;
  }

  updatePlayerHud(ps) {
    const isl = getIslandById(ps.islandId);
    const weapon = getWeaponById(ps.equippedWeapon);
    const rod = getRodById(ps.equippedRod);
    const lure = getLureById(ps.equippedLure);

    document.getElementById('hud-island-tier').textContent = `ISLAND ${isl.id} / ${ISLANDS.length}`;
    document.getElementById('hud-island-name').textContent = isl.name;
    document.getElementById('hud-gold').textContent = ps.gold.toLocaleString();

    const hpPct = Math.max(0, Math.min(100, (ps.hp / ps.maxHp) * 100));
    document.getElementById('hud-hp-fill').style.width = `${hpPct}%`;
    document.getElementById('hud-hp-text').textContent = `${ps.hp} / ${ps.maxHp} HP`;

    document.getElementById('hud-rod-name').textContent = rod.name;
    document.getElementById('hud-lure-name').textContent = `Lure: ${lure.name}`;
    document.getElementById('hud-weapon-name').textContent = weapon.name;
    document.getElementById('hud-ammo-text').textContent =
      ps.reloadTimer > 0 ? 'RELOADING...' : `${ps.ammo} / ${weapon.magSize} • [R] Reload`;
    document.getElementById('hud-fish-count').textContent = ps.fishBag.length;

    document.getElementById('slot-rod').classList.toggle('active', ps.activeSlot === 'rod');
    document.getElementById('slot-weapon').classList.toggle('active', ps.activeSlot === 'weapon');

    // Update Active Quest Tracker
    const qNpc = isl.questNpc;
    const qStatus = ps.quests[isl.id]?.status || 'not_started';
    const qFish = isl.fishPool.find((f) => f.id === qNpc.questFishId);
    const have = ps.fishBag.filter((f) => f.fishId === qNpc.questFishId).length;
    const bossDefeated = ps.defeatedBosses.includes(isl.boss.id);
    const bossLure = getLureById(qNpc.rewardLureId);

    const tracker = document.getElementById('tracker-body');
    if (qStatus === 'not_started') {
      tracker.innerHTML = `<strong>${esc(qNpc.name)}</strong> has a quest!<br/><span class="muted">Walk north &amp; press [E] or open [J].</span>`;
    } else if (qStatus === 'active') {
      const done = have >= qNpc.questCount;
      tracker.innerHTML = `
        <div>Catch <strong>${esc(qFish?.name)}</strong>: <span class="${done ? 'text-green' : 'text-gold'}">${Math.min(have, qNpc.questCount)} / ${qNpc.questCount}</span></div>
        <div class="mini-bar"><div style="width:${Math.min(100, (have / qNpc.questCount) * 100)}%"></div></div>
        <div class="muted">${done ? `Return to ${esc(qNpc.name)} [E] to claim Boss Lure!` : 'Cast off the pier [L-Click] to fish.'}</div>
      `;
    } else if (!bossDefeated) {
      const equipped = ps.equippedLure === bossLure.id;
      tracker.innerHTML = `
        <div>Hunt Boss: <strong class="text-red">${esc(isl.boss.name)}</strong></div>
        <div class="muted">${equipped ? `<strong>${esc(bossLure.name)}</strong> equipped! Cast into water to summon!` : `Equip <strong>${esc(bossLure.name)}</strong> in Bag [I] and cast!`}</div>
      `;
    } else {
      tracker.innerHTML = `
        <div class="text-green"><strong>${esc(isl.name)} Cleared!</strong></div>
        <div class="muted">${isl.id < ISLANDS.length ? 'Press [M] to sail to the next island!' : 'All 5 Fish Bosses conquered!'}</div>
      `;
    }
  }

  updateWorldHud(snap, localId) {
    // Boss Health Bar
    const bossHud = document.getElementById('boss-hud');
    if (snap.boss) {
      bossHud.classList.remove('hidden');
      document.getElementById('boss-name').textContent = snap.boss.name.toUpperCase();
      const pct = Math.max(0, Math.min(100, (snap.boss.hp / snap.boss.maxHp) * 100));
      document.getElementById('boss-hp-fill').style.width = `${pct}%`;
      document.getElementById('boss-hp-text').textContent = `${snap.boss.hp.toLocaleString()} / ${snap.boss.maxHp.toLocaleString()}`;
      const badge = document.getElementById('boss-status-badge');
      if (snap.boss.staggerTimer > 0) {
        badge.classList.remove('hidden');
        badge.textContent = `STAGGERED +50% DMG (${snap.boss.staggerTimer}s)`;
      } else if (snap.boss.hookedCount > 0) {
        badge.classList.remove('hidden');
        badge.textContent = `HOOKED +50% DMG`;
      } else {
        badge.classList.add('hidden');
      }
    } else {
      bossHud.classList.add('hidden');
    }

    // Squad roster
    const squad = snap.squad || [];
    document.getElementById('squad-count').textContent = squad.length;
    const squadList = document.getElementById('squad-list');
    squadList.innerHTML = squad
      .map((m) => {
        const isl = getIslandById(m.islandId);
        return `
          <div class="squad-row">
            <span class="squad-dot" style="background:${esc(m.color)}"></span>
            <span class="squad-name">${esc(m.name)}${m.id === localId ? ' (You)' : ''}</span>
            <span class="squad-isl">I${isl.id}</span>
          </div>
        `;
      })
      .join('');

    // Fishing tension / progress HUD
    const local = (snap.players || []).find((p) => p.id === localId);
    const fishHud = document.getElementById('fishing-hud');
    if (local?.fishing && ['biting', 'reeling', 'boss_hooked'].includes(local.fishing.state)) {
      fishHud.classList.remove('hidden');
      const f = local.fishing;
      document.getElementById('fishing-status-text').textContent =
        f.state === 'biting'
          ? 'FISH ON THE LINE! HOLD LEFT-CLICK!'
          : f.state === 'boss_hooked'
          ? 'BOSS HOOKED! REEL TO STAGGER!'
          : `REELING: ${f.fishName || 'Catch'}`;
      document.getElementById('reel-progress-fill').style.width = `${f.progress}%`;
      const tFill = document.getElementById('reel-tension-fill');
      tFill.style.width = `${f.tension}%`;
      tFill.classList.toggle('danger', f.tension > 72);
    } else {
      fishHud.classList.add('hidden');
    }
  }

  renderModal() {
    const ps = this.getState().playerState;
    if (!ps) return;
    const titleEl = document.getElementById('modal-title');
    const bodyEl = document.getElementById('modal-content');

    if (this.activeModal === 'inventory') {
      titleEl.textContent = `Angler Inventory — ${ps.gold.toLocaleString()}g`;
      bodyEl.innerHTML = this.buildInventoryHtml(ps);
    } else if (this.activeModal === 'shop') {
      const isl = getIslandById(ps.islandId);
      titleEl.textContent = `${isl.shopNpc.name} — ${ps.gold.toLocaleString()}g`;
      bodyEl.innerHTML = this.buildShopHtml(ps);
    } else if (this.activeModal === 'quests') {
      const isl = getIslandById(ps.islandId);
      titleEl.textContent = `NPC Quests — ${isl.questNpc.name}`;
      bodyEl.innerHTML = this.buildQuestsHtml(ps);
    } else if (this.activeModal === 'map') {
      titleEl.textContent = 'Island Travel Map (5 Islands)';
      bodyEl.innerHTML = this.buildMapHtml(ps);
    }
  }

  buildInventoryHtml(ps) {
    const rodStats = getEffectiveRodStats(ps.equippedRod, ps.rodUpgrades);
    const totalFishValue = ps.fishBag.reduce((acc, f) => acc + f.value, 0);

    const fishRows =
      ps.fishBag.length === 0
        ? `<div class="empty-box">Your fish bag is empty. Walk onto the pier and cast your line with Left-Click!</div>`
        : ps.fishBag
            .map(
              (f) => `
          <div class="item-card compact">
            <div class="item-top">
              <span class="rarity-dot" style="background:${esc(f.color)}"></span>
              <strong>${esc(f.name)}</strong>
              ${f.isQuestFish ? '<span class="tag tag-quest">QUEST</span>' : `<span class="tag">${esc(f.rarity)}</span>`}
            </div>
            <div class="item-meta">${f.weightKg} kg &bull; <span class="text-gold">${f.value}g</span></div>
            <button class="btn btn-secondary btn-xs" data-action="sell_fish" data-id="${esc(f.uid)}">Sell (+${f.value}g)</button>
          </div>
        `
            )
            .join('');

    const lureCards = ps.ownedLures
      .map((id) => {
        const l = getLureById(id);
        const eq = ps.equippedLure === l.id;
        return `
        <div class="item-card compact ${eq ? 'equipped' : ''}">
          <div class="item-top">
            <span class="rarity-dot" style="background:${esc(l.color)}"></span>
            <strong>${esc(l.name)}</strong>
            ${l.isBossLure ? '<span class="tag tag-boss">BOSS LURE</span>' : ''}
          </div>
          <div class="item-meta">${esc(l.desc)}</div>
          <button class="btn ${eq ? 'btn-disabled' : 'btn-primary'} btn-xs" data-action="equip_lure" data-id="${esc(l.id)}" ${eq ? 'disabled' : ''}>
            ${eq ? 'Equipped' : 'Equip'}
          </button>
        </div>
      `;
      })
      .join('');

    const rodCards = ps.ownedRods
      .map((id) => {
        const st = getEffectiveRodStats(id, ps.rodUpgrades);
        const eq = ps.equippedRod === id;
        return `
        <div class="item-card compact ${eq ? 'equipped' : ''}">
          <div class="item-top"><strong>${esc(st.rod.name)}</strong><span class="tag">Tier ${st.rod.tier}</span></div>
          <div class="item-meta">Cast: ${st.castDistance}px &bull; Strength: ${st.lineStrength}x &bull; Reel: ${st.reelSpeed}x</div>
          <button class="btn ${eq ? 'btn-disabled' : 'btn-primary'} btn-xs" data-action="equip_rod" data-id="${esc(id)}" ${eq ? 'disabled' : ''}>
            ${eq ? 'Equipped' : 'Equip'}
          </button>
        </div>
      `;
      })
      .join('');

    const weaponCards = ps.ownedWeapons
      .map((id) => {
        const w = getWeaponById(id);
        const eq = ps.equippedWeapon === id;
        return `
        <div class="item-card compact ${eq ? 'equipped' : ''}">
          <div class="item-top"><strong>${esc(w.name)}</strong><span class="tag">Tier ${w.tier}</span></div>
          <div class="item-meta">DMG: ${w.damage}${w.pellets > 1 ? `×${w.pellets}` : ''} &bull; Mag: ${w.magSize}</div>
          <button class="btn ${eq ? 'btn-disabled' : 'btn-primary'} btn-xs" data-action="equip_weapon" data-id="${esc(id)}" ${eq ? 'disabled' : ''}>
            ${eq ? 'Equipped' : 'Equip'}
          </button>
        </div>
      `;
      })
      .join('');

    return `
      <div class="section-header">
        <h3>Caught Fish (${ps.fishBag.length}) &bull; Total Value: <span class="text-gold">${totalFishValue.toLocaleString()}g</span></h3>
        <div class="btn-row">
          <button class="btn btn-primary btn-sm" data-action="sell_all_non_quest">Sell Non-Quest Fish</button>
          <button class="btn btn-secondary btn-sm" data-action="sell_all">Sell All Fish</button>
        </div>
      </div>
      <div class="card-grid">${fishRows}</div>

      <h3 class="mt">Lures &amp; Special Boss Lures</h3>
      <div class="card-grid">${lureCards}</div>

      <div class="split-2 mt">
        <div>
          <h3>Fishing Rods <span class="muted">(Active Cast: ${rodStats.castDistance}px)</span></h3>
          <div class="card-grid single">${rodCards}</div>
        </div>
        <div>
          <h3>Firearms</h3>
          <div class="card-grid single">${weaponCards}</div>
        </div>
      </div>
    `;
  }

  buildShopHtml(ps) {
    const tabs = [
      { id: 'weapons', label: 'Weapons (Tiers 1-5)' },
      { id: 'rods', label: 'Rods & Upgrades' },
      { id: 'lures', label: 'Lures' },
      { id: 'sell', label: `Sell Fish (${ps.fishBag.length})` },
    ];

    const tabBar = `
      <div class="tab-bar">
        ${tabs
          .map(
            (t) =>
              `<button class="tab-btn ${this.shopTab === t.id ? 'active' : ''}" data-action="shop_tab" data-tab="${t.id}">${t.label}</button>`
          )
          .join('')}
      </div>
    `;

    let body = '';

    if (this.shopTab === 'weapons') {
      body = `
        <div class="card-grid">
          ${WEAPONS.map((w) => {
            const owned = ps.ownedWeapons.includes(w.id);
            const eq = ps.equippedWeapon === w.id;
            const locked = w.unlockIsland > ps.unlockedIsland;
            const canAfford = ps.gold >= w.cost;
            let btnHtml = '';
            if (eq) btnHtml = `<button class="btn btn-disabled btn-sm" disabled>Equipped</button>`;
            else if (owned) btnHtml = `<button class="btn btn-secondary btn-sm" data-action="equip_weapon" data-id="${w.id}">Equip</button>`;
            else if (locked) btnHtml = `<button class="btn btn-disabled btn-sm" disabled>Unlock Island ${w.unlockIsland}</button>`;
            else
              btnHtml = `<button class="btn ${canAfford ? 'btn-primary' : 'btn-disabled'} btn-sm" data-action="buy_weapon" data-id="${w.id}" ${
                canAfford ? '' : 'disabled'
              }>Buy ${w.cost.toLocaleString()}g</button>`;

            return `
              <div class="item-card ${eq ? 'equipped' : ''} ${locked ? 'locked' : ''}">
                <div class="item-top">
                  <strong>${esc(w.name)}</strong>
                  <span class="tag">Tier ${w.tier} &bull; ${esc(w.category)}</span>
                </div>
                <p class="item-desc">${esc(w.desc)}</p>
                <div class="stat-pills">
                  <span>DMG ${w.damage}${w.pellets > 1 ? `×${w.pellets}` : ''}</span>
                  <span>MAG ${w.magSize}</span>
                  <span>CRIT ${Math.round(w.critChance * 100)}%</span>
                  ${w.aoeRadius ? '<span class="tag-boss">AOE BLAST</span>' : ''}
                  ${w.piercing ? '<span class="tag-quest">PIERCING</span>' : ''}
                </div>
                ${btnHtml}
              </div>
            `;
          }).join('')}
        </div>
      `;
    } else if (this.shopTab === 'rods') {
      const curStats = getEffectiveRodStats(ps.equippedRod, ps.rodUpgrades);
      const upgradeCards = Object.entries(ROD_UPGRADE_CONFIG.stats)
        .map(([key, cfg]) => {
          const lvl = curStats.levels[key] || 0;
          const cost = getRodUpgradeCost(key, lvl, curStats.rod.tier);
          const maxed = cost === null;
          const canAfford = !maxed && ps.gold >= cost;
          const curVal =
            key === 'castDistance'
              ? `${curStats.castDistance}px`
              : key === 'lineStrength'
              ? `${curStats.lineStrength}x`
              : `${curStats.reelSpeed}x`;

          return `
          <div class="upgrade-card">
            <div class="item-top">
              <strong>${esc(cfg.label)}</strong>
              <span class="tag">Lv ${lvl} / ${ROD_UPGRADE_CONFIG.maxLevel}</span>
            </div>
            <div class="item-meta">Current: <strong class="text-gold">${curVal}</strong></div>
            <p class="item-desc">${esc(cfg.desc)}</p>
            <div class="mini-bar"><div style="width:${(lvl / ROD_UPGRADE_CONFIG.maxLevel) * 100}%"></div></div>
            <button class="btn ${maxed ? 'btn-disabled' : canAfford ? 'btn-primary' : 'btn-disabled'} btn-sm"
              data-action="upgrade_rod" data-stat="${key}" ${maxed || !canAfford ? 'disabled' : ''}>
              ${maxed ? 'MAXED OUT' : `Upgrade (${cost.toLocaleString()}g)`}
            </button>
          </div>
        `;
        })
        .join('');

      const rodBuyCards = RODS.map((r) => {
        const owned = ps.ownedRods.includes(r.id);
        const eq = ps.equippedRod === r.id;
        const locked = r.unlockIsland > ps.unlockedIsland;
        const canAfford = ps.gold >= r.cost;
        let btnHtml = '';
        if (eq) btnHtml = `<button class="btn btn-disabled btn-sm" disabled>Equipped</button>`;
        else if (owned) btnHtml = `<button class="btn btn-secondary btn-sm" data-action="equip_rod" data-id="${r.id}">Equip</button>`;
        else if (locked) btnHtml = `<button class="btn btn-disabled btn-sm" disabled>Unlock Island ${r.unlockIsland}</button>`;
        else
          btnHtml = `<button class="btn ${canAfford ? 'btn-primary' : 'btn-disabled'} btn-sm" data-action="buy_rod" data-id="${r.id}" ${
            canAfford ? '' : 'disabled'
          }>Buy ${r.cost.toLocaleString()}g</button>`;

        return `
          <div class="item-card ${eq ? 'equipped' : ''} ${locked ? 'locked' : ''}">
            <div class="item-top">
              <strong>${esc(r.name)}</strong>
              <span class="tag">Tier ${r.tier}</span>
            </div>
            <p class="item-desc">${esc(r.desc)}</p>
            <div class="stat-pills">
              <span>Cast ${r.baseCastDistance}px</span>
              <span>Strength ${r.baseLineStrength}x</span>
              <span>Reel ${r.baseReelSpeed}x</span>
            </div>
            ${btnHtml}
          </div>
        `;
      }).join('');

      body = `
        <div class="upgrade-banner">
          <h3>Upgrade Active Rod: <span class="text-gold">${esc(curStats.rod.name)}</span></h3>
          <div class="upgrade-grid">${upgradeCards}</div>
        </div>
        <h3 class="mt">Buy New Fishing Rods</h3>
        <div class="card-grid">${rodBuyCards}</div>
      `;
    } else if (this.shopTab === 'lures') {
      const shopLures = LURES.filter((l) => !l.isBossLure);
      body = `
        <div class="card-grid">
          ${shopLures
            .map((l) => {
              const owned = ps.ownedLures.includes(l.id);
              const eq = ps.equippedLure === l.id;
              const locked = l.unlockIsland > ps.unlockedIsland;
              const canAfford = ps.gold >= l.cost;
              let btnHtml = '';
              if (eq) btnHtml = `<button class="btn btn-disabled btn-sm" disabled>Equipped</button>`;
              else if (owned) btnHtml = `<button class="btn btn-secondary btn-sm" data-action="equip_lure" data-id="${l.id}">Equip</button>`;
              else if (locked) btnHtml = `<button class="btn btn-disabled btn-sm" disabled>Unlock Island ${l.unlockIsland}</button>`;
              else
                btnHtml = `<button class="btn ${canAfford ? 'btn-primary' : 'btn-disabled'} btn-sm" data-action="buy_lure" data-id="${l.id}" ${
                  canAfford ? '' : 'disabled'
                }>Buy ${l.cost.toLocaleString()}g</button>`;

              return `
                <div class="item-card ${eq ? 'equipped' : ''} ${locked ? 'locked' : ''}">
                  <div class="item-top">
                    <span class="rarity-dot" style="background:${esc(l.color)}"></span>
                    <strong>${esc(l.name)}</strong>
                    <span class="tag">Island ${l.unlockIsland}+</span>
                  </div>
                  <p class="item-desc">${esc(l.desc)}</p>
                  <div class="stat-pills">
                    <span>Bite ${l.biteRateMult}x</span>
                    <span>Value ${l.valueMult}x</span>
                    ${l.questFishBonus ? `<span>Quest +${Math.round(l.questFishBonus * 100)}%</span>` : ''}
                  </div>
                  ${btnHtml}
                </div>
              `;
            })
            .join('')}
        </div>
        <p class="muted mt">Note: Special Boss Lures cannot be bought — complete each island's NPC Quest [J] to earn them!</p>
      `;
    } else if (this.shopTab === 'sell') {
      const totalVal = ps.fishBag.reduce((acc, f) => acc + f.value, 0);
      body = `
        <div class="section-header">
          <div>Total Fish Bag Value: <strong class="text-gold">${totalVal.toLocaleString()}g</strong></div>
          <div class="btn-row">
            <button class="btn btn-primary btn-sm" data-action="sell_all_non_quest">Sell Non-Quest Fish</button>
            <button class="btn btn-secondary btn-sm" data-action="sell_all">Sell All Fish</button>
          </div>
        </div>
        <div class="card-grid mt">
          ${
            ps.fishBag.length === 0
              ? '<div class="empty-box">No fish in bag yet.</div>'
              : ps.fishBag
                  .map(
                    (f) => `
                <div class="item-card compact">
                  <div class="item-top">
                    <span class="rarity-dot" style="background:${esc(f.color)}"></span>
                    <strong>${esc(f.name)}</strong>
                    ${f.isQuestFish ? '<span class="tag tag-quest">QUEST</span>' : ''}
                  </div>
                  <div class="item-meta">${f.weightKg}kg &bull; <span class="text-gold">${f.value}g</span></div>
                  <button class="btn btn-secondary btn-xs" data-action="sell_fish" data-id="${esc(f.uid)}">Sell (+${f.value}g)</button>
                </div>
              `
                  )
                  .join('')
          }
        </div>
      `;
    }

    return tabBar + body;
  }

  buildQuestsHtml(ps) {
    const isl = getIslandById(ps.islandId);
    const qNpc = isl.questNpc;
    const qStatus = ps.quests[isl.id]?.status || 'not_started';
    const qFish = isl.fishPool.find((f) => f.id === qNpc.questFishId);
    const rewardLure = getLureById(qNpc.rewardLureId);
    const have = ps.fishBag.filter((f) => f.fishId === qNpc.questFishId).length;
    const ready = have >= qNpc.questCount;

    let actionBtn = '';
    if (qStatus === 'not_started') {
      actionBtn = `<button class="btn btn-primary" data-action="quest_accept">Accept Quest</button>`;
    } else if (qStatus === 'active') {
      actionBtn = `<button class="btn ${ready ? 'btn-primary' : 'btn-disabled'}" data-action="quest_turn_in" ${ready ? '' : 'disabled'}>
        ${ready ? `Turn In ${qNpc.questCount} ${esc(qFish?.name)} & Claim Boss Lure` : `Catch ${qNpc.questCount - have} more ${esc(qFish?.name)}`}
      </button>`;
    } else {
      const equipped = ps.equippedLure === rewardLure.id;
      actionBtn = equipped
        ? `<div class="tag tag-boss">BOSS LURE EQUIPPED — CAST IN DEEP WATER TO SUMMON ${esc(isl.boss.name.toUpperCase())}!</div>`
        : `<button class="btn btn-primary" data-action="equip_lure" data-id="${rewardLure.id}">Equip ${esc(rewardLure.name)}</button>`;
    }

    const overview = ISLANDS.map((item) => {
      const st = ps.quests[item.id]?.status || 'not_started';
      const killed = ps.defeatedBosses.includes(item.boss.id);
      const locked = item.id > ps.unlockedIsland;
      return `
        <div class="quest-row-summary ${item.id === isl.id ? 'current' : ''}">
          <div>
            <strong>Island ${item.id}: ${esc(item.name)}</strong>
            <div class="muted">NPC: ${esc(item.questNpc.name)} &bull; Boss: ${esc(item.boss.name)}</div>
          </div>
          <div class="btn-row">
            <span class="tag ${st === 'completed' ? 'tag-quest' : ''}">
              ${locked ? 'LOCKED' : st === 'completed' ? 'LURE EARNED' : st === 'active' ? 'IN PROGRESS' : 'AVAILABLE'}
            </span>
            ${killed ? '<span class="tag tag-boss">BOSS SLAIN</span>' : ''}
          </div>
        </div>
      `;
    }).join('');

    return `
      <div class="npc-dialog-box">
        <div class="npc-avatar" style="background:${esc(qNpc.color)}"></div>
        <div class="npc-dialog-body">
          <div class="npc-title">${esc(qNpc.name)} <span class="muted">&mdash; ${esc(qNpc.title)}</span></div>
          <p class="npc-quote">"${esc(qNpc.greeting)}"</p>
          <div class="quest-req-box">
            <div><strong>Objective:</strong> Bring ${qNpc.questCount} &times; <span class="text-gold">${esc(qFish?.name)}</span> (${Math.min(have, qNpc.questCount)} / ${qNpc.questCount})</div>
            <div><strong>Reward:</strong> <span class="text-gold">+${qNpc.rewardGold}g</span> &amp; <strong class="text-cyan">${esc(rewardLure.name)}</strong> (Summons ${esc(isl.boss.name)})</div>
          </div>
          <div class="mt-sm">${actionBtn}</div>
        </div>
      </div>

      <h3 class="mt">All 5 Island Quests &amp; Boss Progression</h3>
      <div class="quest-list">${overview}</div>
    `;
  }

  buildMapHtml(ps) {
    const squad = this.getState().snapshot?.squad || [];
    return `
      <div class="map-grid">
        ${ISLANDS.map((isl) => {
          const locked = isl.id > ps.unlockedIsland;
          const current = isl.id === ps.islandId;
          const bossKilled = ps.defeatedBosses.includes(isl.boss.id);
          const friendsHere = squad.filter((m) => m.islandId === isl.id);
          return `
            <div class="map-card ${current ? 'current' : ''} ${locked ? 'locked' : ''}" style="border-top: 4px solid ${esc(isl.theme.accent)}">
              <div class="item-top">
                <strong>${isl.id}. ${esc(isl.name)}</strong>
                ${bossKilled ? '<span class="tag tag-quest">CLEARED</span>' : locked ? '<span class="tag">LOCKED</span>' : '<span class="tag tag-boss">UNLOCKED</span>'}
              </div>
              <div class="muted">${esc(isl.subtitle)}</div>
              <div class="map-details">
                <div><strong>Quest NPC:</strong> ${esc(isl.questNpc.name)}</div>
                <div><strong>Fish Boss:</strong> <span class="text-red">${esc(isl.boss.name)}</span> (${isl.boss.maxHp.toLocaleString()} HP)</div>
                <div><strong>Bounty:</strong> <span class="text-gold">${isl.boss.bountyGold.toLocaleString()}g</span></div>
              </div>
              ${
                friendsHere.length > 0
                  ? `<div class="map-friends">Squad here: ${friendsHere.map((f) => `<span style="color:${esc(f.color)}">${esc(f.name)}</span>`).join(', ')}</div>`
                  : ''
              }
              <button class="btn ${current ? 'btn-disabled' : locked ? 'btn-disabled' : 'btn-primary'} btn-sm"
                data-action="travel" data-island-id="${isl.id}" ${current || locked ? 'disabled' : ''}>
                ${current ? 'Currently Here' : locked ? `Defeat Island ${isl.id - 1} Boss` : 'Sail Here'}
              </button>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }
}
