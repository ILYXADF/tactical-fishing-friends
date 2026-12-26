--!strict
-- Authoritative Co-op Multiplayer Server for Tactical Fishing Friends (Roblox)

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local ProximityPromptService = game:GetService("ProximityPromptService")
local RunService = game:GetService("RunService")
local Debris = game:GetService("Debris")

local GameData = require(ReplicatedStorage:WaitForChild("Shared"):WaitForChild("GameData"))

-- Create Remotes
local remotes = ReplicatedStorage:FindFirstChild("Remotes")
if not remotes then
	remotes = Instance.new("Folder")
	remotes.Name = "Remotes"
	remotes.Parent = ReplicatedStorage
end

local function makeRemote(name: string): RemoteEvent
	local r = remotes:FindFirstChild(name) :: RemoteEvent?
	if not r then
		r = Instance.new("RemoteEvent")
		r.Name = name
		r.Parent = remotes
	end
	return r
end

local GameAction = makeRemote("GameAction")
local StateSync = makeRemote("StateSync")
local BossSync = makeRemote("BossSync")
local Notify = makeRemote("Notify")

-- Server State
local playerData: { [Player]: any } = {}
local activeFishing: { [Player]: any } = {}
local activeBosses: { [number]: any } = {} -- islandId -> boss runtime table
local serverUnlockedIsland = 1
local uidCounter = 1

local function nextUid(prefix: string): string
	uidCounter += 1
	return prefix .. "_" .. tostring(uidCounter)
end

local function syncPlayer(player: Player)
	local d = playerData[player]
	if not d then
		return
	end
	d.unlockedIsland = math.max(d.unlockedIsland, serverUnlockedIsland)

	local ls = player:FindFirstChild("leaderstats")
	if ls then
		local goldVal = ls:FindFirstChild("Gold") :: IntValue?
		local islVal = ls:FindFirstChild("Island") :: IntValue?
		if goldVal then
			goldVal.Value = d.gold
		end
		if islVal then
			islVal.Value = d.islandId
		end
	end

	local f = activeFishing[player]
	StateSync:FireClient(player, {
		islandId = d.islandId,
		unlockedIsland = d.unlockedIsland,
		gold = d.gold,
		activeSlot = d.activeSlot,
		ownedWeapons = d.ownedWeapons,
		equippedWeapon = d.equippedWeapon,
		ammo = d.ammo,
		reloading = d.reloadEnd > os.clock(),
		ownedRods = d.ownedRods,
		equippedRod = d.equippedRod,
		rodUpgrades = d.rodUpgrades,
		ownedLures = d.ownedLures,
		equippedLure = d.equippedLure,
		fishBag = d.fishBag,
		quests = d.quests,
		defeatedBosses = d.defeatedBosses,
		fishing = if f
			then {
				state = f.state,
				progress = math.floor(f.progress),
				tension = math.floor(f.tension),
				fishName = if f.fish then f.fish.name else nil,
			}
			else nil,
	})
end

local function notify(player: Player, text: string, kind: string?)
	Notify:FireClient(player, { text = text, kind = kind or "info" })
end

local function notifyIsland(islandId: number, text: string, kind: string?)
	for pl, d in pairs(playerData) do
		if d.islandId == islandId then
			notify(pl, text, kind)
		end
	end
end

local function clearFishing(player: Player)
	local f = activeFishing[player]
	if not f then
		return
	end
	if f.bobber then
		f.bobber:Destroy()
	end
	if f.beam then
		f.beam:Destroy()
	end
	if f.playerAttachment then
		f.playerAttachment:Destroy()
	end
	activeFishing[player] = nil
	syncPlayer(player)
end

-- Build 3D Boss Model
local function spawnBossModel(isl: any, spawnPos: Vector3)
	local bCfg = isl.boss
	local model = Instance.new("Model")
	model.Name = "FishBoss_" .. tostring(isl.id)

	local body = Instance.new("Part")
	body.Name = "Primary"
	body.Anchored = true
	body.CanCollide = false
	body.Size = bCfg.size
	body.Position = spawnPos
	body.Color = bCfg.color
	body.Material = Enum.Material.SmoothPlastic
	body.Parent = model

	local tail = Instance.new("Part")
	tail.Name = "Tail"
	tail.Anchored = true
	tail.CanCollide = false
	tail.Size = Vector3.new(bCfg.size.X * 0.4, bCfg.size.Y * 0.9, bCfg.size.Z * 0.5)
	tail.Position = spawnPos + Vector3.new(0, 0, bCfg.size.Z * 0.65)
	tail.Color = bCfg.accentColor
	tail.Material = Enum.Material.Neon
	tail.Parent = model

	local fin = Instance.new("Part")
	fin.Name = "DorsalFin"
	fin.Anchored = true
	fin.CanCollide = false
	fin.Size = Vector3.new(2.5, bCfg.size.Y * 0.6, bCfg.size.Z * 0.45)
	fin.Position = spawnPos + Vector3.new(0, bCfg.size.Y * 0.65, 0)
	fin.Color = bCfg.accentColor
	fin.Material = Enum.Material.Neon
	fin.Parent = model

	model.PrimaryPart = body
	model.Parent = workspace

	return model, body, tail, fin
end

local function broadcastBossState(islandId: number)
	local b = activeBosses[islandId]
	local payload = if b
		then {
			islandId = islandId,
			name = b.cfg.name,
			hp = math.max(0, math.floor(b.hp)),
			maxHp = b.cfg.maxHp,
			staggered = b.staggerEnd > os.clock(),
		}
		else { islandId = islandId, cleared = true }

	for pl, d in pairs(playerData) do
		if d.islandId == islandId then
			BossSync:FireClient(pl, payload)
		end
	end
end

local function summonBoss(islandId: number, summoner: Player)
	if activeBosses[islandId] then
		notify(summoner, "The Fish Boss is already surfaced! Hook it with Rod [1] or shoot [2]!", "info")
		return
	end
	local isl = GameData.getIsland(islandId)
	local spawnPos = isl.center + Vector3.new(0, 4, 130)
	local model, body, tail, fin = spawnBossModel(isl, spawnPos)

	activeBosses[islandId] = {
		islandId = islandId,
		cfg = isl.boss,
		hp = isl.boss.maxHp,
		model = model,
		body = body,
		tail = tail,
		fin = fin,
		phase = 0,
		staggerEnd = os.clock() + 3.0,
	}

	notifyIsland(islandId, summoner.Name .. " summoned " .. isl.boss.name .. "! Shoot [2] & hook with Rod [1] to stagger (+50% DMG)!", "boss")
	broadcastBossState(islandId)
end

local function damageBoss(islandId: number, amount: number, attacker: Player)
	local b = activeBosses[islandId]
	if not b then
		return
	end
	local mult = if b.staggerEnd > os.clock() then 1.5 else 1.0
	local finalDmg = math.floor(amount * mult + 0.5)
	b.hp -= finalDmg

	-- Brief hit flash
	b.body.Color = Color3.new(1, 1, 1)
	task.delay(0.08, function()
		if b.body and b.body.Parent then
			b.body.Color = b.cfg.color
		end
	end)

	if b.hp <= 0 then
		local pos = b.body.Position
		b.model:Destroy()
		activeBosses[islandId] = nil

		local exp = Instance.new("Explosion")
		exp.BlastRadius = 0
		exp.BlastPressure = 0
		exp.Position = pos
		exp.Parent = workspace

		local nextIsl = math.min(#GameData.ISLANDS, islandId + 1)
		serverUnlockedIsland = math.max(serverUnlockedIsland, nextIsl)

		for pl, d in pairs(playerData) do
			d.unlockedIsland = math.max(d.unlockedIsland, serverUnlockedIsland)
			if d.islandId == islandId then
				d.gold += b.cfg.bountyGold
				if not table.find(d.defeatedBosses, b.cfg.id) then
					table.insert(d.defeatedBosses, b.cfg.id)
				end
				notify(
					pl,
					b.cfg.name .. " DEFEATED! +" .. tostring(b.cfg.bountyGold) .. "g" .. (if islandId < #GameData.ISLANDS then " & Unlocked Island " .. tostring(nextIsl) .. " [M]!" else " — ALL 5 ISLANDS CONQUERED!"),
					"victory"
				)
			end
			syncPlayer(pl)
		end
		broadcastBossState(islandId)
	else
		broadcastBossState(islandId)
	end
end

-- Roll fish catch
local function rollFish(isl: any, lure: any, d: any)
	if lure.goldCrateChance and math.random() < lure.goldCrateChance then
		return {
			id = "gold_crate",
			name = "Sunken Gold Crate",
			rarity = "Treasure",
			value = math.floor((85 + isl.id * 95) * (0.9 + math.random() * 0.35)),
			difficulty = 1.0 + isl.id * 0.25,
			isCrate = true,
		}
	end

	local total = 0
	local weights = {}
	for i, fish in ipairs(isl.fishPool) do
		local w = fish.weight
		if fish.isQuestFish then
			local qActive = d.quests[isl.id] == "active"
			w *= 1 + (lure.questFishBonus or 0) + (if qActive then 0.35 else 0)
		end
		if fish.rarity == "Uncommon" then
			w *= 1 + (lure.rarityBonus or 0) * 0.7
		elseif fish.rarity == "Rare" then
			w *= 1 + (lure.rarityBonus or 0) * 1.4
		end
		weights[i] = w
		total += w
	end

	local roll = math.random() * total
	for i, fish in ipairs(isl.fishPool) do
		roll -= weights[i]
		if roll <= 0 then
			return fish
		end
	end
	return isl.fishPool[1]
end

-- Draw neon tracer beam
local function spawnTracer(fromPos: Vector3, toPos: Vector3, color: Color3, thickness: number)
	local dist = (toPos - fromPos).Magnitude
	local part = Instance.new("Part")
	part.Anchored = true
	part.CanCollide = false
	part.Material = Enum.Material.Neon
	part.Color = color
	part.Size = Vector3.new(thickness, thickness, dist)
	part.CFrame = CFrame.lookAt(fromPos, toPos) * CFrame.new(0, 0, -dist / 2)
	part.Parent = workspace
	Debris:AddItem(part, 0.12)
end

-- Handle player joining / leaving
Players.PlayerAdded:Connect(function(player)
	local ls = Instance.new("Folder")
	ls.Name = "leaderstats"
	ls.Parent = player

	local goldVal = Instance.new("IntValue")
	goldVal.Name = "Gold"
	goldVal.Value = 80
	goldVal.Parent = ls

	local islVal = Instance.new("IntValue")
	islVal.Name = "Island"
	islVal.Value = 1
	islVal.Parent = ls

	local quests = {}
	for _, isl in ipairs(GameData.ISLANDS) do
		quests[isl.id] = "not_started"
	end

	playerData[player] = {
		islandId = 1,
		unlockedIsland = serverUnlockedIsland,
		gold = 80,
		activeSlot = "rod",
		ownedWeapons = { "glock18" },
		equippedWeapon = "glock18",
		ammo = GameData.getWeapon("glock18").magSize,
		reloadEnd = 0,
		lastFire = 0,
		ownedRods = { "bamboo" },
		equippedRod = "bamboo",
		rodUpgrades = {
			bamboo = { castDistance = 0, lineStrength = 0, reelSpeed = 0 },
		},
		ownedLures = { "basic_bait" },
		equippedLure = "basic_bait",
		fishBag = {},
		quests = quests,
		defeatedBosses = {},
	}

	player.CharacterAdded:Connect(function(char)
		task.wait(0.2)
		local d = playerData[player]
		if d then
			local isl = GameData.getIsland(d.islandId)
			local hrp = char:WaitForChild("HumanoidRootPart", 5) :: BasePart?
			if hrp then
				hrp.CFrame = CFrame.new(isl.center + Vector3.new(0, 10, 6))
			end
			syncPlayer(player)
			broadcastBossState(d.islandId)
		end
	end)

	syncPlayer(player)
end)

Players.PlayerRemoving:Connect(function(player)
	clearFishing(player)
	playerData[player] = nil
end)

-- Handle ProximityPrompts on NPCs and Travel Boat
ProximityPromptService.PromptTriggered:Connect(function(prompt, player)
	local actionType = prompt:GetAttribute("ActionType")
	if actionType == "quest" or actionType == "shop" or actionType == "map" then
		Notify:FireClient(player, { openModal = actionType })
	end
end)

-- Handle Client Actions
GameAction.OnServerEvent:Connect(function(player, payload)
	local d = playerData[player]
	if not d or typeof(payload) ~= "table" then
		return
	end
	local action = payload.action

	if action == "set_slot" then
		if payload.slot == "rod" or payload.slot == "weapon" then
			d.activeSlot = payload.slot
			syncPlayer(player)
		end
	elseif action == "cast" then
		local char = player.Character
		local hrp = char and char:FindFirstChild("HumanoidRootPart") :: BasePart?
		if not hrp then
			return
		end
		if activeFishing[player] then
			clearFishing(player)
			return
		end

		local rodStats = GameData.getEffectiveRodStats(d.equippedRod, d.rodUpgrades)
		local lure = GameData.getLure(d.equippedLure)
		local isl = GameData.getIsland(d.islandId)
		local aimPos = if typeof(payload.targetPos) == "Vector3"
			then payload.targetPos
			else (hrp.Position + hrp.CFrame.LookVector * rodStats.castDistance)

		local flatDelta = Vector3.new(aimPos.X - hrp.Position.X, 0, aimPos.Z - hrp.Position.Z)
		local dist = math.clamp(flatDelta.Magnitude, 18, rodStats.castDistance)
		local dir = if flatDelta.Magnitude > 0.1 then flatDelta.Unit else Vector3.new(0, 0, 1)
		local bobPos = Vector3.new(hrp.Position.X + dir.X * dist, 0.5, hrp.Position.Z + dir.Z * dist)

		-- Check if hooking an active Fish Boss!
		local boss = activeBosses[d.islandId]
		if boss and (bobPos - boss.body.Position).Magnitude < 45 then
			local bobber = Instance.new("Part")
			bobber.Name = "Bobber_" .. player.Name
			bobber.Shape = Enum.PartType.Ball
			bobber.Anchored = true
			bobber.CanCollide = false
			bobber.Size = Vector3.new(2, 2, 2)
			bobber.Color = Color3.fromRGB(250, 204, 21)
			bobber.Material = Enum.Material.Neon
			bobber.Position = boss.body.Position
			bobber.Parent = workspace

			local a0 = Instance.new("Attachment", hrp)
			local a1 = Instance.new("Attachment", bobber)
			local beam = Instance.new("Beam")
			beam.Attachment0 = a0
			beam.Attachment1 = a1
			beam.Width0 = 0.25
			beam.Width1 = 0.25
			beam.Color = ColorSequence.new(Color3.fromRGB(250, 204, 21))
			beam.Parent = bobber

			activeFishing[player] = {
				state = "boss_hooked",
				bobber = bobber,
				beam = beam,
				playerAttachment = a0,
				progress = 10,
				tension = 15,
				reeling = false,
				lureId = lure.id,
			}
			notify(player, "Hooked " .. boss.cfg.name .. "! Hold Click to reel & STAGGER (+50% gun DMG)!", "success")
			syncPlayer(player)
			return
		end

		if lure.isBossLure and lure.bossIslandId ~= d.islandId then
			local targetIsl = GameData.getIsland(lure.bossIslandId)
			notify(player, lure.name .. " only works at " .. targetIsl.name .. "!", "warn")
			return
		end

		local bobber = Instance.new("Part")
		bobber.Name = "Bobber_" .. player.Name
		bobber.Shape = Enum.PartType.Ball
		bobber.Anchored = true
		bobber.CanCollide = false
		bobber.Size = Vector3.new(1.8, 1.8, 1.8)
		bobber.Color = Color3.fromRGB(239, 68, 68)
		bobber.Material = Enum.Material.Neon
		bobber.Position = bobPos
		bobber.Parent = workspace

		local a0 = Instance.new("Attachment", hrp)
		local a1 = Instance.new("Attachment", bobber)
		local beam = Instance.new("Beam")
		beam.Attachment0 = a0
		beam.Attachment1 = a1
		beam.Width0 = 0.14
		beam.Width1 = 0.14
		beam.Color = ColorSequence.new(Color3.new(1, 1, 1))
		beam.Parent = bobber

		local waitTime = if lure.isBossLure then 2.0 else math.max(1.0, (3.4 / lure.biteRateMult) * (0.75 + math.random() * 0.5))
		activeFishing[player] = {
			state = "waiting",
			bobber = bobber,
			beam = beam,
			playerAttachment = a0,
			timer = waitTime,
			progress = 0,
			tension = 0,
			reeling = false,
			lureId = lure.id,
			fish = nil,
		}
		syncPlayer(player)
	elseif action == "set_reeling" then
		local f = activeFishing[player]
		if f then
			f.reeling = payload.reeling == true
			if f.state == "biting" and f.reeling then
				f.state = "reeling"
				f.progress = 15
				f.tension = 15
				syncPlayer(player)
			end
		end
	elseif action == "cancel_cast" then
		clearFishing(player)
	elseif action == "reload" then
		local w = GameData.getWeapon(d.equippedWeapon)
		if d.reloadEnd <= os.clock() and d.ammo < w.magSize then
			d.reloadEnd = os.clock() + w.reloadTime
			syncPlayer(player)
			task.delay(w.reloadTime, function()
				if playerData[player] == d then
					d.ammo = w.magSize
					d.reloadEnd = 0
					syncPlayer(player)
				end
			end)
		end
	elseif action == "shoot" then
		local char = player.Character
		local hrp = char and char:FindFirstChild("HumanoidRootPart") :: BasePart?
		if not hrp then
			return
		end
		local w = GameData.getWeapon(d.equippedWeapon)
		local now = os.clock()
		if d.reloadEnd > now or (now - d.lastFire) < w.fireRate * 0.85 then
			return
		end
		if d.ammo <= 0 then
			d.reloadEnd = now + w.reloadTime
			syncPlayer(player)
			task.delay(w.reloadTime, function()
				if playerData[player] == d then
					d.ammo = w.magSize
					d.reloadEnd = 0
					syncPlayer(player)
				end
			end)
			return
		end

		d.ammo -= 1
		d.lastFire = now

		local origin = hrp.Position + Vector3.new(0, 1.5, 0)
		local targetPos = if typeof(payload.targetPos) == "Vector3" then payload.targetPos else (origin + hrp.CFrame.LookVector * w.range)
		local baseDir = (targetPos - origin)
		if baseDir.Magnitude < 0.1 then
			baseDir = hrp.CFrame.LookVector
		else
			baseDir = baseDir.Unit
		end

		local boss = activeBosses[d.islandId]
		for _ = 1, w.pellets do
			local spreadVec = Vector3.new((math.random() - 0.5) * w.spread, (math.random() - 0.5) * w.spread, (math.random() - 0.5) * w.spread)
			local dir = (baseDir + spreadVec).Unit
			local endPos = origin + dir * w.range
			local hitBoss = false

			if boss and boss.body and boss.body.Parent then
				local toBoss = boss.body.Position - origin
				local proj = toBoss:Dot(dir)
				if proj > 0 and proj <= w.range then
					local closest = origin + dir * proj
					local hitRadius = math.max(boss.cfg.size.X, boss.cfg.size.Z) * 0.65 + (if w.aoeRadius > 0 then w.aoeRadius * 0.5 else 2)
					if (closest - boss.body.Position).Magnitude <= hitRadius then
						endPos = closest
						hitBoss = true
					end
				end
			end

			spawnTracer(origin, endPos, w.color, if w.id == "rocket_launcher" then 0.9 elseif w.id == "sniper" then 0.45 else 0.22)

			if w.aoeRadius > 0 then
				local exp = Instance.new("Explosion")
				exp.BlastRadius = 0
				exp.BlastPressure = 0
				exp.Position = endPos
				exp.Parent = workspace
			end

			if hitBoss then
				local isCrit = math.random() < w.critChance
				local dmg = math.floor(w.damage * (if isCrit then w.critMult else 1))
				damageBoss(d.islandId, dmg, player)
			end
		end

		if d.ammo <= 0 then
			d.reloadEnd = now + w.reloadTime
			task.delay(w.reloadTime, function()
				if playerData[player] == d then
					d.ammo = w.magSize
					d.reloadEnd = 0
					syncPlayer(player)
				end
			end)
		end
		syncPlayer(player)
	elseif action == "quest_accept" then
		local isl = GameData.getIsland(d.islandId)
		if d.quests[isl.id] == "not_started" then
			d.quests[isl.id] = "active"
			notify(player, "Quest Accepted! Catch " .. tostring(isl.questNpc.questCount) .. " quest fish!", "info")
			syncPlayer(player)
		end
	elseif action == "quest_turn_in" then
		local isl = GameData.getIsland(d.islandId)
		local qNpc = isl.questNpc
		local count = 0
		for _, f in ipairs(d.fishBag) do
			if f.fishId == qNpc.questFishId then
				count += 1
			end
		end
		if count < qNpc.questCount then
			notify(player, "Need " .. tostring(qNpc.questCount) .. " quest fish (you have " .. tostring(count) .. ").", "warn")
			return
		end
		local removed = 0
		local newBag = {}
		for _, f in ipairs(d.fishBag) do
			if f.fishId == qNpc.questFishId and removed < qNpc.questCount then
				removed += 1
			else
				table.insert(newBag, f)
			end
		end
		d.fishBag = newBag
		d.quests[isl.id] = "completed"
		d.gold += qNpc.rewardGold
		if not table.find(d.ownedLures, qNpc.rewardLureId) then
			table.insert(d.ownedLures, qNpc.rewardLureId)
		end
		d.equippedLure = qNpc.rewardLureId
		local lure = GameData.getLure(qNpc.rewardLureId)
		notify(player, "Quest Complete! +" .. tostring(qNpc.rewardGold) .. "g & Equipped " .. lure.name .. "! Cast off pier to summon " .. isl.boss.name .. "!", "success")
		syncPlayer(player)
	elseif action == "sell_all_non_quest" or action == "sell_all" then
		local keepQuest = action == "sell_all_non_quest"
		local activeQuestIds: { [string]: boolean } = {}
		if keepQuest then
			for _, isl in ipairs(GameData.ISLANDS) do
				if d.quests[isl.id] ~= "completed" then
					activeQuestIds[isl.questNpc.questFishId] = true
				end
			end
		end
		local earned = 0
		local soldCount = 0
		local remaining = {}
		for _, f in ipairs(d.fishBag) do
			if keepQuest and activeQuestIds[f.fishId] then
				table.insert(remaining, f)
			else
				earned += f.value
				soldCount += 1
			end
		end
		if soldCount == 0 then
			notify(player, "No eligible fish to sell.", "info")
			return
		end
		d.fishBag = remaining
		d.gold += earned
		notify(player, "Sold " .. tostring(soldCount) .. " fish for +" .. tostring(earned) .. "g!", "success")
		syncPlayer(player)
	elseif action == "buy_weapon" then
		local w = GameData.getWeapon(payload.itemId)
		if table.find(d.ownedWeapons, w.id) then
			d.equippedWeapon = w.id
			d.ammo = w.magSize
			d.reloadEnd = 0
			syncPlayer(player)
			return
		end
		if w.unlockIsland > math.max(d.unlockedIsland, serverUnlockedIsland) then
			notify(player, "Unlock Island " .. tostring(w.unlockIsland) .. " first!", "warn")
			return
		end
		if d.gold < w.cost then
			notify(player, "Need " .. tostring(w.cost) .. "g for " .. w.name, "warn")
			return
		end
		d.gold -= w.cost
		table.insert(d.ownedWeapons, w.id)
		d.equippedWeapon = w.id
		d.ammo = w.magSize
		d.reloadEnd = 0
		notify(player, "Purchased & equipped " .. w.name .. "!", "success")
		syncPlayer(player)
	elseif action == "buy_rod" then
		local r = GameData.getRod(payload.itemId)
		if table.find(d.ownedRods, r.id) then
			d.equippedRod = r.id
			syncPlayer(player)
			return
		end
		if r.unlockIsland > math.max(d.unlockedIsland, serverUnlockedIsland) then
			notify(player, "Unlock Island " .. tostring(r.unlockIsland) .. " first!", "warn")
			return
		end
		if d.gold < r.cost then
			notify(player, "Need " .. tostring(r.cost) .. "g for " .. r.name, "warn")
			return
		end
		d.gold -= r.cost
		table.insert(d.ownedRods, r.id)
		d.equippedRod = r.id
		if not d.rodUpgrades[r.id] then
			d.rodUpgrades[r.id] = { castDistance = 0, lineStrength = 0, reelSpeed = 0 }
		end
		notify(player, "Purchased & equipped " .. r.name .. "!", "success")
		syncPlayer(player)
	elseif action == "upgrade_rod" then
		local statKey = tostring(payload.statKey)
		if not (GameData.ROD_UPGRADES.stats :: any)[statKey] then
			return
		end
		local rod = GameData.getRod(d.equippedRod)
		if not d.rodUpgrades[rod.id] then
			d.rodUpgrades[rod.id] = { castDistance = 0, lineStrength = 0, reelSpeed = 0 }
		end
		local curLvl = d.rodUpgrades[rod.id][statKey] or 0
		local cost = GameData.getUpgradeCost(statKey, curLvl, rod.tier)
		if not cost then
			notify(player, "Stat already maxed!", "info")
			return
		end
		if d.gold < cost then
			notify(player, "Need " .. tostring(cost) .. "g to upgrade.", "warn")
			return
		end
		d.gold -= cost
		d.rodUpgrades[rod.id][statKey] = curLvl + 1
		notify(player, "Upgraded " .. rod.name .. " " .. statKey .. " to Lv " .. tostring(curLvl + 1) .. "!", "success")
		syncPlayer(player)
	elseif action == "buy_lure" then
		local l = GameData.getLure(payload.itemId)
		if table.find(d.ownedLures, l.id) then
			d.equippedLure = l.id
			syncPlayer(player)
			return
		end
		if l.isBossLure then
			notify(player, "Earn Special Boss Lures from Island Quest NPCs!", "warn")
			return
		end
		if l.unlockIsland > math.max(d.unlockedIsland, serverUnlockedIsland) then
			notify(player, "Unlock Island " .. tostring(l.unlockIsland) .. " first!", "warn")
			return
		end
		if d.gold < l.cost then
			notify(player, "Need " .. tostring(l.cost) .. "g for " .. l.name, "warn")
			return
		end
		d.gold -= l.cost
		table.insert(d.ownedLures, l.id)
		d.equippedLure = l.id
		notify(player, "Purchased & equipped " .. l.name .. "!", "success")
		syncPlayer(player)
	elseif action == "equip_lure" then
		if table.find(d.ownedLures, payload.itemId) then
			d.equippedLure = payload.itemId
			syncPlayer(player)
		end
	elseif action == "travel" then
		local targetId = tonumber(payload.islandId) or 1
		local maxUnlocked = math.max(d.unlockedIsland, serverUnlockedIsland)
		if targetId < 1 or targetId > #GameData.ISLANDS or targetId > maxUnlocked then
			notify(player, "Defeat the previous island's Fish Boss to unlock this island!", "warn")
			return
		end
		clearFishing(player)
		d.islandId = targetId
		local isl = GameData.getIsland(targetId)
		local char = player.Character
		local hrp = char and char:FindFirstChild("HumanoidRootPart") :: BasePart?
		if hrp then
			hrp.CFrame = CFrame.new(isl.center + Vector3.new(0, 10, 6))
		end
		notify(player, "Sailed to " .. isl.name .. "!", "info")
		syncPlayer(player)
		broadcastBossState(targetId)
	end
end)

-- Main Server Heartbeat (Fishing + 3D Boss Animation)
local syncAccum = 0
RunService.Heartbeat:Connect(function(dt)
	syncAccum += dt
	local doSync = syncAccum >= 0.12
	if doSync then
		syncAccum = 0
	end

	-- Animate Active Bosses
	for islandId, b in pairs(activeBosses) do
		local isl = GameData.getIsland(islandId)
		local slow = if b.staggerEnd > os.clock() then 0.3 else 1.0
		b.phase += dt * 1.1 * slow
		local pos = isl.center + Vector3.new(math.sin(b.phase) * 55, 3 + math.sin(b.phase * 2.5) * 1.5, 130 + math.cos(b.phase * 0.8) * 20)
		b.body.Position = pos
		b.tail.Position = pos + Vector3.new(math.sin(b.phase * 5) * 3, 0, b.cfg.size.Z * 0.65)
		b.fin.Position = pos + Vector3.new(0, b.cfg.size.Y * 0.65, 0)
	end

	-- Update Fishing Loops
	for player, f in pairs(activeFishing) do
		local d = playerData[player]
		if not d then
			clearFishing(player)
			continue
		end
		local isl = GameData.getIsland(d.islandId)
		local rodStats = GameData.getEffectiveRodStats(d.equippedRod, d.rodUpgrades)
		local lure = GameData.getLure(f.lureId)

		if f.state == "waiting" then
			f.timer -= dt
			if f.timer <= 0 then
				if lure.isBossLure and lure.bossIslandId == isl.id and not activeBosses[isl.id] then
					clearFishing(player)
					summonBoss(isl.id, player)
					continue
				end
				f.fish = rollFish(isl, lure, d)
				f.state = "biting"
				f.timer = 2.8
				f.bobber.Color = Color3.fromRGB(250, 204, 21)
				notify(player, "BITE! Hold Left-Click to reel in!", "info")
				syncPlayer(player)
			end
		elseif f.state == "biting" then
			f.timer -= dt
			if f.timer <= 0 then
				clearFishing(player)
				notify(player, "The fish got away! Hold Left-Click on the bite.", "warn")
			end
		elseif f.state == "reeling" then
			local diff = f.fish.difficulty or 1
			if f.reeling then
				f.progress = math.min(100, f.progress + (30 * rodStats.reelSpeed / (diff ^ 0.55)) * dt)
				f.tension = math.min(100, f.tension + (34 * (diff ^ 0.7) / rodStats.lineStrength) * dt)
			else
				f.tension = math.max(0, f.tension - (44 * math.sqrt(rodStats.lineStrength)) * dt)
				f.progress = math.max(0, f.progress - (7 * diff) * dt)
			end

			if f.tension >= 100 then
				clearFishing(player)
				notify(player, "Line snapped! Release Click when tension gets high or upgrade Line Strength.", "error")
			elseif f.progress >= 100 then
				local fish = f.fish
				clearFishing(player)
				if fish.isCrate then
					d.gold += fish.value
					notify(player, "Reeled up a Sunken Gold Crate (+" .. tostring(fish.value) .. "g)!", "success")
				else
					local val = math.floor(fish.value * (lure.valueMult or 1))
					table.insert(d.fishBag, {
						uid = nextUid("fish"),
						fishId = fish.id,
						name = fish.name,
						rarity = fish.rarity,
						value = val,
						isQuestFish = fish.isQuestFish == true,
					})
					notify(player, "Caught " .. fish.name .. " (+" .. tostring(val) .. "g value)!", "success")
				end
				syncPlayer(player)
			elseif doSync then
				syncPlayer(player)
			end
		elseif f.state == "boss_hooked" then
			local boss = activeBosses[d.islandId]
			if not boss then
				clearFishing(player)
				continue
			end
			f.bobber.Position = boss.body.Position
			if f.reeling then
				f.progress = math.min(100, f.progress + (34 * rodStats.reelSpeed) * dt)
				f.tension = math.min(100, f.tension + (38 / rodStats.lineStrength) * dt)
			else
				f.tension = math.max(0, f.tension - (42 * math.sqrt(rodStats.lineStrength)) * dt)
				f.progress = math.max(0, f.progress - 7 * dt)
			end

			if f.tension >= 100 then
				clearFishing(player)
				notify(player, "Boss snapped your tether! Upgrade Line Strength.", "warn")
			elseif f.progress >= 100 then
				boss.staggerEnd = os.clock() + 6.5
				clearFishing(player)
				damageBoss(d.islandId, math.floor(75 * rodStats.lineStrength * rodStats.reelSpeed), player)
				notifyIsland(d.islandId, player.Name .. " STAGGERED " .. boss.cfg.name .. "! (+50% Firearm Damage for 6.5s!)", "boss")
				broadcastBossState(d.islandId)
			elseif doSync then
				syncPlayer(player)
			end
		end
	end
end)
