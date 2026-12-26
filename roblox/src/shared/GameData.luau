--!strict
-- Shared game configuration for Tactical Fishing Friends (Roblox Edition)

local GameData = {}

GameData.ISLAND_SPACING = 340
GameData.WATER_Y = 0

GameData.WEAPONS = {
	{
		id = "glock18",
		tier = 1,
		name = "Glock 18",
		category = "Sidearm",
		cost = 0,
		unlockIsland = 1,
		damage = 22,
		fireRate = 0.24,
		range = 210,
		pellets = 1,
		spread = 0.02,
		magSize = 15,
		reloadTime = 1.1,
		critChance = 0.12,
		critMult = 1.5,
		aoeRadius = 0,
		color = Color3.fromRGB(253, 224, 71),
		desc = "Reliable starter sidearm for fending off sea critters and bosses.",
	},
	{
		id = "shotgun",
		tier = 2,
		name = "Tactical Shotgun",
		category = "Shotgun",
		cost = 420,
		unlockIsland = 1,
		damage = 18,
		fireRate = 0.72,
		range = 155,
		pellets = 6,
		spread = 0.12,
		magSize = 6,
		reloadTime = 1.6,
		critChance = 0.14,
		critMult = 1.5,
		aoeRadius = 0,
		color = Color3.fromRGB(251, 146, 60),
		desc = "6-pellet buckshot burst that shreds armored boss scales.",
	},
	{
		id = "smg",
		tier = 2,
		name = "Tactical SMG",
		category = "SMG",
		cost = 680,
		unlockIsland = 2,
		damage = 19,
		fireRate = 0.11,
		range = 195,
		pellets = 1,
		spread = 0.05,
		magSize = 32,
		reloadTime = 1.35,
		critChance = 0.12,
		critMult = 1.5,
		aoeRadius = 0,
		color = Color3.fromRGB(56, 189, 248),
		desc = "Rapid-fire tactical submachine gun with fast reload.",
	},
	{
		id = "assault_rifle",
		tier = 3,
		name = "Assault Rifle",
		category = "Rifle",
		cost = 1550,
		unlockIsland = 3,
		damage = 40,
		fireRate = 0.14,
		range = 260,
		pellets = 1,
		spread = 0.025,
		magSize = 30,
		reloadTime = 1.5,
		critChance = 0.18,
		critMult = 1.65,
		aoeRadius = 0,
		color = Color3.fromRGB(74, 222, 128),
		desc = "High-velocity automatic rifle built for heavy boss DPS.",
	},
	{
		id = "sniper",
		tier = 4,
		name = "Heavy Sniper Rifle",
		category = "Sniper",
		cost = 3200,
		unlockIsland = 4,
		damage = 230,
		fireRate = 1.05,
		range = 380,
		pellets = 1,
		spread = 0.002,
		magSize = 5,
		reloadTime = 2.0,
		critChance = 0.45,
		critMult = 2.1,
		aoeRadius = 0,
		color = Color3.fromRGB(192, 132, 252),
		desc = "Anti-materiel precision rifle with devastating single-target crits.",
	},
	{
		id = "rocket_launcher",
		tier = 5,
		name = "Rocket Launcher",
		category = "Heavy Explosive",
		cost = 6200,
		unlockIsland = 5,
		damage = 380,
		fireRate = 1.35,
		range = 300,
		pellets = 1,
		spread = 0.01,
		magSize = 3,
		reloadTime = 2.3,
		critChance = 0.2,
		critMult = 1.5,
		aoeRadius = 38,
		color = Color3.fromRGB(244, 63, 94),
		desc = "Explosive warhead launcher dealing massive AoE blast damage.",
	},
}

GameData.RODS = {
	{
		id = "bamboo",
		tier = 1,
		name = "Bamboo Rod",
		cost = 0,
		unlockIsland = 1,
		baseCastDistance = 55,
		baseLineStrength = 1.0,
		baseReelSpeed = 1.0,
		color = Color3.fromRGB(217, 119, 6),
		desc = "Humble coastal bamboo pole for Starter Cove.",
	},
	{
		id = "fiberglass",
		tier = 2,
		name = "Fiberglass Rod",
		cost = 320,
		unlockIsland = 1,
		baseCastDistance = 75,
		baseLineStrength = 1.35,
		baseReelSpeed = 1.25,
		color = Color3.fromRGB(6, 182, 212),
		desc = "Flexible composite rod with stronger braided line.",
	},
	{
		id = "carbon_fiber",
		tier = 3,
		name = "Carbon Fiber Rod",
		cost = 1050,
		unlockIsland = 2,
		baseCastDistance = 95,
		baseLineStrength = 1.75,
		baseReelSpeed = 1.55,
		color = Color3.fromRGB(100, 116, 139),
		desc = "Ultra-light tactical carbon blank for swamp monsters.",
	},
	{
		id = "titanium",
		tier = 4,
		name = "Titanium Rod",
		cost = 2600,
		unlockIsland = 3,
		baseCastDistance = 115,
		baseLineStrength = 2.25,
		baseReelSpeed = 1.9,
		color = Color3.fromRGB(226, 232, 240),
		desc = "Cryo-forged titanium tackle that shrugs off boss tension.",
	},
	{
		id = "abyssal",
		tier = 5,
		name = "Abyssal Rod",
		cost = 5400,
		unlockIsland = 4,
		baseCastDistance = 140,
		baseLineStrength = 2.9,
		baseReelSpeed = 2.35,
		color = Color3.fromRGB(244, 63, 94),
		desc = "Volcanic apex rod forged to tether colossal leviathans.",
	},
}

GameData.ROD_UPGRADES = {
	maxLevel = 5,
	stats = {
		castDistance = {
			label = "Cast Distance",
			baseCost = 110,
			costScale = 1.75,
			bonusPerLevel = 12,
			desc = "Cast further into deep water.",
		},
		lineStrength = {
			label = "Line Strength",
			baseCost = 130,
			costScale = 1.8,
			bonusPerLevel = 0.25,
			desc = "Higher tension resistance against big fish & bosses.",
		},
		reelSpeed = {
			label = "Reel Speed",
			baseCost = 120,
			costScale = 1.75,
			bonusPerLevel = 0.22,
			desc = "Reel catches in faster and stagger bosses quicker.",
		},
	},
}

GameData.LURES = {
	{
		id = "basic_bait",
		name = "Basic Bait",
		cost = 0,
		unlockIsland = 1,
		isBossLure = false,
		biteRateMult = 1.0,
		rarityBonus = 0,
		questFishBonus = 0,
		valueMult = 1.0,
		desc = "Standard bait. Catches local island fish.",
	},
	{
		id = "shiny_spinner",
		name = "Shiny Spinner",
		cost = 160,
		unlockIsland = 1,
		isBossLure = false,
		biteRateMult = 1.35,
		rarityBonus = 0.25,
		questFishBonus = 0.15,
		valueMult = 1.1,
		desc = "+35% bite speed and attracts rarer fish.",
	},
	{
		id = "deep_sea_jig",
		name = "Deep-Sea Jig",
		cost = 480,
		unlockIsland = 2,
		isBossLure = false,
		biteRateMult = 1.55,
		rarityBonus = 0.45,
		questFishBonus = 0.25,
		valueMult = 1.25,
		desc = "+55% bite rate and +25% fish sell value.",
	},
	{
		id = "magnetic_lure",
		name = "Magnetic Lure",
		cost = 1150,
		unlockIsland = 3,
		isBossLure = false,
		biteRateMult = 1.75,
		rarityBonus = 0.55,
		questFishBonus = 0.45,
		valueMult = 1.35,
		goldCrateChance = 0.18,
		desc = "+45% Quest Fish attraction and reels up Gold Crates!",
	},
	{
		id = "abyssal_flare",
		name = "Abyssal Flare Lure",
		cost = 2400,
		unlockIsland = 4,
		isBossLure = false,
		biteRateMult = 2.0,
		rarityBonus = 0.8,
		questFishBonus = 0.5,
		valueMult = 1.55,
		goldCrateChance = 0.22,
		desc = "2x bite speed & massive payouts.",
	},
	-- Quest-locked Special Boss Lures
	{
		id = "boss_lure_1",
		name = "Golden Snapper Plug",
		cost = 0,
		unlockIsland = 1,
		isBossLure = true,
		bossIslandId = 1,
		biteRateMult = 1.6,
		rarityBonus = 0.2,
		questFishBonus = 0,
		valueMult = 1.0,
		desc = "Special Boss Lure for Starter Cove. Summons Giant Snapping Bass!",
	},
	{
		id = "boss_lure_2",
		name = "Chrome Barracuda Spoon",
		cost = 0,
		unlockIsland = 2,
		isBossLure = true,
		bossIslandId = 2,
		biteRateMult = 1.6,
		rarityBonus = 0.2,
		questFishBonus = 0,
		valueMult = 1.0,
		desc = "Special Boss Lure for Coral Reefs. Summons Armored Barracuda!",
	},
	{
		id = "boss_lure_3",
		name = "Stinkbait Crown Rig",
		cost = 0,
		unlockIsland = 3,
		isBossLure = true,
		bossIslandId = 3,
		biteRateMult = 1.6,
		rarityBonus = 0.2,
		questFishBonus = 0,
		valueMult = 1.0,
		desc = "Special Boss Lure for Murky Swamp. Summons Mutant Catfish King!",
	},
	{
		id = "boss_lure_4",
		name = "Cryo Sturgeon Jigger",
		cost = 0,
		unlockIsland = 4,
		isBossLure = true,
		bossIslandId = 4,
		biteRateMult = 1.6,
		rarityBonus = 0.2,
		questFishBonus = 0,
		valueMult = 1.0,
		desc = "Special Boss Lure for Frozen Fjord. Summons Frostbite Sturgeon!",
	},
	{
		id = "boss_lure_5",
		name = "Magma Core Harpoon-Lure",
		cost = 0,
		unlockIsland = 5,
		isBossLure = true,
		bossIslandId = 5,
		biteRateMult = 1.6,
		rarityBonus = 0.2,
		questFishBonus = 0,
		valueMult = 1.0,
		desc = "Special Boss Lure for Volcanic Abyss. Summons Magma Leviathan!",
	},
}

GameData.ISLANDS = {
	{
		id = 1,
		name = "Starter Cove",
		subtitle = "Sunlit Shallows & Sandy Pier",
		center = Vector3.new(0, 0, 0),
		landColor = Color3.fromRGB(224, 195, 138),
		grassColor = Color3.fromRGB(92, 160, 62),
		dockColor = Color3.fromRGB(146, 94, 52),
		accentColor = Color3.fromRGB(56, 189, 248),
		questNpc = {
			name = "Captain Barnaby",
			title = "Cove Harbor Master",
			greeting = "Ahoy! Catch 10 Cove Snappers and bring them to me for the Golden Snapper Plug to summon the Giant Snapping Bass!",
			questFishId = "cove_snapper",
			questCount = 10,
			rewardLureId = "boss_lure_1",
			rewardGold = 150,
			color = Color3.fromRGB(245, 158, 11),
		},
		shopNpc = {
			name = "Bait & Bullets Outpost",
			keeper = "Salty Pete",
			color = Color3.fromRGB(56, 189, 248),
		},
		fishPool = {
			{ id = "cove_snapper", name = "Cove Snapper", rarity = "Quest", weight = 36, value = 26, difficulty = 0.9, isQuestFish = true },
			{ id = "coastal_sardine", name = "Coastal Sardine", rarity = "Common", weight = 28, value = 18, difficulty = 0.7 },
			{ id = "silver_mackerel", name = "Silver Mackerel", rarity = "Common", weight = 20, value = 30, difficulty = 0.95 },
			{ id = "sunburst_perch", name = "Sunburst Perch", rarity = "Uncommon", weight = 12, value = 52, difficulty = 1.2 },
			{ id = "golden_flounder", name = "Golden Flounder", rarity = "Rare", weight = 5, value = 115, difficulty = 1.5 },
		},
		boss = {
			id = "boss_1",
			name = "Giant Snapping Bass",
			maxHp = 900,
			size = Vector3.new(18, 12, 26),
			bountyGold = 500,
			color = Color3.fromRGB(21, 128, 61),
			accentColor = Color3.fromRGB(253, 224, 71),
		},
	},
	{
		id = 2,
		name = "Coral Reefs",
		subtitle = "Azure Lagoon & Razor Corals",
		center = Vector3.new(340, 0, 0),
		landColor = Color3.fromRGB(246, 212, 168),
		grassColor = Color3.fromRGB(244, 114, 182),
		dockColor = Color3.fromRGB(180, 108, 52),
		accentColor = Color3.fromRGB(45, 212, 191),
		questNpc = {
			name = "Marina the Diver",
			title = "Reef Biologist",
			greeting = "Catch 10 Reef Parrotfish for my decoy rig and claim the Chrome Barracuda Spoon!",
			questFishId = "reef_parrotfish",
			questCount = 10,
			rewardLureId = "boss_lure_2",
			rewardGold = 350,
			color = Color3.fromRGB(45, 212, 191),
		},
		shopNpc = {
			name = "Reef Armory & Tackle",
			keeper = "Coral Jack",
			color = Color3.fromRGB(244, 114, 182),
		},
		fishPool = {
			{ id = "reef_parrotfish", name = "Reef Parrotfish", rarity = "Quest", weight = 35, value = 55, difficulty = 1.25, isQuestFish = true },
			{ id = "clown_tang", name = "Clown Tang", rarity = "Common", weight = 26, value = 40, difficulty = 1.0 },
			{ id = "neon_triggerfish", name = "Neon Triggerfish", rarity = "Common", weight = 20, value = 65, difficulty = 1.3 },
			{ id = "tiger_grouper", name = "Tiger Grouper", rarity = "Uncommon", weight = 13, value = 110, difficulty = 1.6 },
			{ id = "prism_lionfish", name = "Prism Lionfish", rarity = "Rare", weight = 6, value = 220, difficulty = 1.95 },
		},
		boss = {
			id = "boss_2",
			name = "Armored Barracuda",
			maxHp = 1900,
			size = Vector3.new(16, 11, 34),
			bountyGold = 1100,
			color = Color3.fromRGB(100, 116, 139),
			accentColor = Color3.fromRGB(56, 189, 248),
		},
	},
	{
		id = 3,
		name = "Murky Swamp",
		subtitle = "Foggy Cypress Bayou",
		center = Vector3.new(680, 0, 0),
		landColor = Color3.fromRGB(82, 92, 58),
		grassColor = Color3.fromRGB(63, 98, 18),
		dockColor = Color3.fromRGB(87, 66, 49),
		accentColor = Color3.fromRGB(132, 204, 22),
		questNpc = {
			name = "Old Man Gator",
			title = "Bayou Tracker",
			greeting = "Bring me 10 Bayou Gar and I will brew the Stinkbait Crown Rig to summon the Mutant Catfish King!",
			questFishId = "bayou_gar",
			questCount = 10,
			rewardLureId = "boss_lure_3",
			rewardGold = 700,
			color = Color3.fromRGB(132, 204, 22),
		},
		shopNpc = {
			name = "Bayou Surplus & Bait",
			keeper = "Swamp Bertha",
			color = Color3.fromRGB(163, 230, 53),
		},
		fishPool = {
			{ id = "bayou_gar", name = "Bayou Gar", rarity = "Quest", weight = 34, value = 105, difficulty = 1.65, isQuestFish = true },
			{ id = "swamp_bream", name = "Swamp Bream", rarity = "Common", weight = 26, value = 82, difficulty = 1.4 },
			{ id = "mud_eel", name = "Mud Eel", rarity = "Common", weight = 20, value = 120, difficulty = 1.75 },
			{ id = "bullhead_perch", name = "Bullhead Perch", rarity = "Uncommon", weight = 13, value = 190, difficulty = 2.0 },
			{ id = "albino_bowfin", name = "Albino Bowfin", rarity = "Rare", weight = 7, value = 380, difficulty = 2.4 },
		},
		boss = {
			id = "boss_3",
			name = "Mutant Catfish King",
			maxHp = 3500,
			size = Vector3.new(24, 15, 34),
			bountyGold = 2200,
			color = Color3.fromRGB(77, 124, 15),
			accentColor = Color3.fromRGB(190, 242, 100),
		},
	},
	{
		id = 4,
		name = "Frozen Fjord",
		subtitle = "Glacial Cliffs & Drift Ice",
		center = Vector3.new(1020, 0, 0),
		landColor = Color3.fromRGB(226, 232, 240),
		grassColor = Color3.fromRGB(148, 197, 235),
		dockColor = Color3.fromRGB(71, 85, 105),
		accentColor = Color3.fromRGB(103, 232, 249),
		questNpc = {
			name = "Freya Icehook",
			title = "Fjord Huntress",
			greeting = "Catch 10 Glacial Char and take my Cryo Sturgeon Jigger to draw out the Frostbite Sturgeon!",
			questFishId = "glacial_char",
			questCount = 10,
			rewardLureId = "boss_lure_4",
			rewardGold = 1300,
			color = Color3.fromRGB(103, 232, 249),
		},
		shopNpc = {
			name = "Nordic Ordnance & Rods",
			keeper = "Bjorn",
			color = Color3.fromRGB(56, 189, 248),
		},
		fishPool = {
			{ id = "glacial_char", name = "Glacial Char", rarity = "Quest", weight = 34, value = 190, difficulty = 2.1, isQuestFish = true },
			{ id = "arctic_cod", name = "Arctic Cod", rarity = "Common", weight = 26, value = 150, difficulty = 1.8 },
			{ id = "frost_herring", name = "Frost Herring", rarity = "Common", weight = 20, value = 215, difficulty = 2.15 },
			{ id = "ice_halibut", name = "Ice Halibut", rarity = "Uncommon", weight = 13, value = 340, difficulty = 2.5 },
			{ id = "aurora_salmon", name = "Aurora Salmon", rarity = "Rare", weight = 7, value = 640, difficulty = 2.9 },
		},
		boss = {
			id = "boss_4",
			name = "Frostbite Sturgeon",
			maxHp = 5800,
			size = Vector3.new(22, 16, 40),
			bountyGold = 4200,
			color = Color3.fromRGB(2, 132, 199),
			accentColor = Color3.fromRGB(224, 242, 254),
		},
	},
	{
		id = 5,
		name = "Volcanic Abyss",
		subtitle = "Obsidian Pier & Boiling Magma Sea",
		center = Vector3.new(1360, 0, 0),
		landColor = Color3.fromRGB(41, 37, 36),
		grassColor = Color3.fromRGB(234, 88, 12),
		dockColor = Color3.fromRGB(63, 63, 70),
		accentColor = Color3.fromRGB(249, 115, 22),
		questNpc = {
			name = "Commander Vulcan",
			title = "Abyssal Vanguard",
			greeting = "Bring me 10 Obsidian Anglers and arm yourself with the Magma Core Harpoon-Lure to slay the Magma Leviathan!",
			questFishId = "obsidian_angler",
			questCount = 10,
			rewardLureId = "boss_lure_5",
			rewardGold = 2500,
			color = Color3.fromRGB(249, 115, 22),
		},
		shopNpc = {
			name = "Volcanic Heavy Armory",
			keeper = "Forge-Master Rex",
			color = Color3.fromRGB(239, 68, 68),
		},
		fishPool = {
			{ id = "obsidian_angler", name = "Obsidian Angler", rarity = "Quest", weight = 34, value = 330, difficulty = 2.6, isQuestFish = true },
			{ id = "ember_snapper", name = "Ember Snapper", rarity = "Common", weight = 26, value = 260, difficulty = 2.25 },
			{ id = "cinder_eel", name = "Cinder Eel", rarity = "Common", weight = 20, value = 370, difficulty = 2.65 },
			{ id = "basalt_tuna", name = "Basalt Tuna", rarity = "Uncommon", weight = 13, value = 580, difficulty = 3.0 },
			{ id = "abyssal_crownfish", name = "Abyssal Crownfish", rarity = "Rare", weight = 7, value = 1100, difficulty = 3.4 },
		},
		boss = {
			id = "boss_5",
			name = "Magma Leviathan",
			maxHp = 9800,
			size = Vector3.new(28, 20, 48),
			bountyGold = 10000,
			color = Color3.fromRGB(185, 28, 28),
			accentColor = Color3.fromRGB(251, 191, 36),
		},
	},
}

function GameData.getIsland(id: number)
	return GameData.ISLANDS[id] or GameData.ISLANDS[1]
end

function GameData.getWeapon(id: string)
	for _, w in ipairs(GameData.WEAPONS) do
		if w.id == id then
			return w
		end
	end
	return GameData.WEAPONS[1]
end

function GameData.getRod(id: string)
	for _, r in ipairs(GameData.RODS) do
		if r.id == id then
			return r
		end
	end
	return GameData.RODS[1]
end

function GameData.getLure(id: string)
	for _, l in ipairs(GameData.LURES) do
		if l.id == id then
			return l
		end
	end
	return GameData.LURES[1]
end

function GameData.getUpgradeCost(statKey: string, currentLevel: number, rodTier: number): number?
	local cfg = (GameData.ROD_UPGRADES.stats :: any)[statKey]
	if not cfg or currentLevel >= GameData.ROD_UPGRADES.maxLevel then
		return nil
	end
	local tierMult = 1 + (rodTier - 1) * 0.45
	return math.floor(cfg.baseCost * (cfg.costScale ^ currentLevel) * tierMult + 0.5)
end

function GameData.getEffectiveRodStats(rodId: string, upgradesMap: { [string]: any }?)
	local rod = GameData.getRod(rodId)
	local u = if upgradesMap and upgradesMap[rod.id]
		then upgradesMap[rod.id]
		else { castDistance = 0, lineStrength = 0, reelSpeed = 0 }
	return {
		rod = rod,
		levels = u,
		castDistance = rod.baseCastDistance + (u.castDistance or 0) * GameData.ROD_UPGRADES.stats.castDistance.bonusPerLevel,
		lineStrength = rod.baseLineStrength + (u.lineStrength or 0) * GameData.ROD_UPGRADES.stats.lineStrength.bonusPerLevel,
		reelSpeed = rod.baseReelSpeed + (u.reelSpeed or 0) * GameData.ROD_UPGRADES.stats.reelSpeed.bonusPerLevel,
	}
end

return GameData
