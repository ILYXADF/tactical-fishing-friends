# Tactical Fishing Friends

A real-time co-op multiplayer fishing and boss-combat web game built with **HTML5 Canvas**, **Vite**, **Node.js**, **Express**, and **Socket.io**.

Join a shared room with friends, cast your lines across **5 distinct islands**, complete NPC fishing quests to earn **Special Boss Lures**, upgrade your rods and firearms at island shops, and team up to stagger and take down colossal **Fish Bosses**.

---

## Features

### Co-op Multiplayer
- Create or join shared lobbies using a **Room Code** (or click the Room pill in-game to copy a direct `?room=CODE` invite link).
- Real-time synchronization for player movement, fishing lines & bobbers, projectiles, explosions, hostile sea creatures, shared Fish Boss HP bars, and squad chat.
- Defeating a Fish Boss awards bounty gold to everyone on the island and unlocks the next island for your squad.

### 5 Islands & Fish Bosses
| Island | Biome | Quest NPC | Quest Fish (10x) | Special Boss Lure | Fish Boss |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1. Starter Cove** | Sunlit sandy pier | Captain Barnaby | Cove Snapper | Golden Snapper Plug | **Giant Snapping Bass** |
| **2. Coral Reefs** | Azure lagoon & corals | Marina the Diver | Reef Parrotfish | Chrome Barracuda Spoon | **Armored Barracuda** |
| **3. Murky Swamp** | Foggy cypress bayou | Old Man Gator | Bayou Gar | Stinkbait Crown Rig | **Mutant Catfish King** |
| **4. Frozen Fjord** | Glacial cliffs & ice | Freya Icehook | Glacial Char | Cryo Sturgeon Jigger | **Frostbite Sturgeon** |
| **5. Volcanic Abyss** | Obsidian pier & magma | Commander Vulcan | Obsidian Angler | Magma Core Harpoon-Lure | **Magma Leviathan** |

### Island Shop & Gear Progression
- **Firearms (Tiers 1–5):**
  - Tier 1: **Glock 18** (starter sidearm)
  - Tier 2: **Tactical Shotgun** (6-pellet spread) & **Tactical SMG** (high-RPM)
  - Tier 3: **Assault Rifle**
  - Tier 4: **Heavy Sniper Rifle** (piercing rounds & massive crits)
  - Tier 5: **Rocket Launcher** (explosive AoE blast damage)
- **Fishing Rods & Upgrades:**
  - 5 Rod Tiers: **Bamboo**, **Fiberglass**, **Carbon Fiber**, **Titanium**, **Abyssal**
  - Upgrade your equipped rod's **Cast Distance**, **Line Strength**, and **Reel Speed** up to Lv 5 each.
- **Lures:**
  - Shop lures: **Basic Bait**, **Shiny Spinner**, **Deep-Sea Jig**, **Magnetic Lure** (attracts quest fish & sunken gold crates), and **Abyssal Flare Lure**.
  - **Special Boss Lures:** Quest-locked rewards earned per island.

---

## Quick Start

### Prerequisites
- [Node.js](https://nodejs.org/) v18+

### Install & Run (Development)
```bash
npm install
npm run dev
```

This starts both the multiplayer backend (`http://localhost:3001`) and the Vite frontend (`http://localhost:5173`). Open `http://localhost:5173` in one or more browser tabs to play solo or test co-op locally.

### Production Build & Run
```bash
npm run build
npm start
```

The Express server automatically serves the built `dist/` bundle on `http://localhost:3001` (or `process.env.PORT`).

### Roblox Studio & Rojo Edition
This repository also includes a full 3D **Roblox Studio (Luau + Rojo)** version in `roblox/src/` with `default.project.json`, `aftman.toml`, and `rokit.toml` configured for Rojo `7.8.1`:

```bash
# Start live Rojo sync server on localhost:34872 (or use the Rojo extension in VS Code)
rojo serve

# Or build a standalone Roblox place file
rojo build -o tactical-fishing-friends.rbxl
```

Then open Roblox Studio, click the **Rojo** plugin → **Connect** (`localhost:34872`), and press **Play**!

---

## Controls

| Input | Action |
| :--- | :--- |
| `W A S D` / Arrow Keys | Move around the island & piers |
| `Space` | Tactical Dash (brief dodge invulnerability) |
| `1` / `2` / `Q` | Switch between Fishing Rod and Firearm |
| `Left-Click` (Rod Mode) | Hold & release to cast; hold when biting to reel in (watch Line Tension!) |
| `Left-Click` (Weapon Mode) | Fire equipped firearm |
| `Right-Click` | Quick-fire equipped firearm anytime |
| `R` | Reload firearm |
| `E` | Interact with nearby Quest NPC, Shop NPC, or Travel Boat |
| `I` / `B` / `J` / `M` | Open Inventory / Shop / Quests / Island Travel Map |
| `Enter` | Focus squad chat |

> **Boss Tip:** When a Fish Boss is active, cast your fishing rod directly onto it to tether and reel it until **STAGGERED (+50% Firearm Damage)**, then unload with your heaviest weapons!

---

## Project Structure

```text
tactical-fishing-friends/
├── index.html          # Main entry HTML & HUD/Modal markup
├── vite.config.js      # Vite dev server & Socket.io proxy
├── shared/
│   └── gameData.js     # Islands, fish pools, bosses, weapons, rods, upgrades & lures
├── server/
│   ├── index.js        # Express + Socket.io multiplayer server
│   └── GameRoom.js     # Authoritative room simulation (30Hz tick)
└── client/
    ├── main.js         # Socket wiring, lobby, input & game loop
    ├── renderer.js     # HTML5 Canvas 2D biome, boss, fishing & combat renderer
    ├── ui.js           # HUD, Inventory, Shop, Quest Dialog & Island Map UI
    ├── audio.js        # Procedural Web Audio API sound effects
    └── styles.css      # Tactical nautical UI styling
```
