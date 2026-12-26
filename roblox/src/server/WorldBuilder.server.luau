--!strict
-- Procedurally constructs the 5-Island Ocean World in Workspace at server start

local ReplicatedStorage = game:GetService("ReplicatedStorage")
local GameData = require(ReplicatedStorage:WaitForChild("Shared"):WaitForChild("GameData"))

local worldFolder = workspace:FindFirstChild("TFF_World")
if worldFolder then
	worldFolder:Destroy()
end

worldFolder = Instance.new("Folder")
worldFolder.Name = "TFF_World"
worldFolder.Parent = workspace

local function makePart(props: { [string]: any }, parent: Instance): Part
	local p = Instance.new("Part")
	p.Anchored = true
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	for k, v in pairs(props) do
		(p :: any)[k] = v
	end
	p.Parent = parent
	return p
end

local function addOverheadLabel(part: BasePart, title: string, subtitle: string, accent: Color3)
	local gui = Instance.new("BillboardGui")
	gui.Size = UDim2.fromOffset(220, 56)
	gui.StudsOffset = Vector3.new(0, 4.5, 0)
	gui.AlwaysOnTop = true
	gui.MaxDistance = 120
	gui.Parent = part

	local bg = Instance.new("Frame")
	bg.Size = UDim2.fromScale(1, 1)
	bg.BackgroundColor3 = Color3.fromRGB(10, 20, 36)
	bg.BackgroundTransparency = 0.25
	bg.Parent = gui
	Instance.new("UICorner", bg).CornerRadius = UDim.new(0, 8)

	local stroke = Instance.new("UIStroke")
	stroke.Color = accent
	stroke.Thickness = 2
	stroke.Parent = bg

	local tLabel = Instance.new("TextLabel")
	tLabel.Size = UDim2.new(1, -8, 0.55, 0)
	tLabel.Position = UDim2.fromOffset(4, 2)
	tLabel.BackgroundTransparency = 1
	tLabel.Font = Enum.Font.GothamBold
	tLabel.TextScaled = true
	tLabel.TextColor3 = Color3.new(1, 1, 1)
	tLabel.Text = title
	tLabel.Parent = bg

	local sLabel = Instance.new("TextLabel")
	sLabel.Size = UDim2.new(1, -8, 0.4, 0)
	sLabel.Position = UDim2.new(0, 4, 0.55, 0)
	sLabel.BackgroundTransparency = 1
	sLabel.Font = Enum.Font.GothamSemibold
	sLabel.TextScaled = true
	sLabel.TextColor3 = accent
	sLabel.Text = subtitle
	sLabel.Parent = bg
end

local function buildNpc(parent: Instance, pos: Vector3, name: string, subtitle: string, color: Color3, promptText: string, actionType: string, islandId: number)
	local model = Instance.new("Model")
	model.Name = name
	model.Parent = parent

	local torso = makePart({
		Name = "Torso",
		Size = Vector3.new(3.2, 4.2, 2),
		Position = pos + Vector3.new(0, 2.2, 0),
		Color = color,
		Material = Enum.Material.SmoothPlastic,
	}, model)

	local head = makePart({
		Name = "Head",
		Shape = Enum.PartType.Ball,
		Size = Vector3.new(2.2, 2.2, 2.2),
		Position = pos + Vector3.new(0, 5.4, 0),
		Color = Color3.fromRGB(245, 208, 172),
		Material = Enum.Material.SmoothPlastic,
	}, model)

	makePart({
		Name = "Hat",
		Size = Vector3.new(3.2, 0.6, 3.2),
		Position = pos + Vector3.new(0, 6.5, 0),
		Color = Color3.fromRGB(20, 30, 46),
	}, model)

	addOverheadLabel(head, name, subtitle, color)

	local prompt = Instance.new("ProximityPrompt")
	prompt.ActionText = promptText
	prompt.ObjectText = name
	prompt.HoldDuration = 0
	prompt.MaxActivationDistance = 14
	prompt:SetAttribute("ActionType", actionType)
	prompt:SetAttribute("IslandId", islandId)
	prompt.Parent = torso

	return model
end

-- Remove default Baseplate if present so our ocean shines
local oldBaseplate = workspace:FindFirstChild("Baseplate")
if oldBaseplate then
	oldBaseplate:Destroy()
end

-- Endless Ocean Surface
makePart({
	Name = "OceanSurface",
	Size = Vector3.new(2400, 4, 900),
	Position = Vector3.new(680, -2, 60),
	Color = Color3.fromRGB(12, 108, 168),
	Material = Enum.Material.Water,
	Transparency = 0.15,
}, worldFolder)

makePart({
	Name = "OceanFloor",
	Size = Vector3.new(2400, 4, 900),
	Position = Vector3.new(680, -24, 60),
	Color = Color3.fromRGB(5, 25, 45),
	Material = Enum.Material.Slate,
}, worldFolder)

-- Build all 5 Islands
for _, isl in ipairs(GameData.ISLANDS) do
	local islFolder = Instance.new("Folder")
	islFolder.Name = "Island_" .. tostring(isl.id)
	islFolder.Parent = worldFolder

	local c = isl.center

	-- Main island landmass
	makePart({
		Name = "MainLand",
		Size = Vector3.new(110, 8, 95),
		Position = c + Vector3.new(0, 2, -25),
		Color = isl.landColor,
		Material = if isl.id == 4 then Enum.Material.Snow elseif isl.id == 5 then Enum.Material.Basalt else Enum.Material.Sand,
	}, islFolder)

	-- Accent biome ridge
	makePart({
		Name = "BiomeRidge",
		Size = Vector3.new(96, 4, 38),
		Position = c + Vector3.new(0, 7, -50),
		Color = isl.grassColor,
		Material = if isl.id == 5 then Enum.Material.Neon else Enum.Material.Grass,
	}, islFolder)

	-- Fishing Pier extending into deep water (+Z)
	makePart({
		Name = "MainPier",
		Size = Vector3.new(24, 2, 74),
		Position = c + Vector3.new(0, 5.2, 54),
		Color = isl.dockColor,
		Material = if isl.id == 5 then Enum.Material.DiamondPlate else Enum.Material.WoodPlanks,
	}, islFolder)

	-- Pier Support Pilings
	for _, px in ipairs({ -10, 10 }) do
		for _, pz in ipairs({ 30, 55, 84 }) do
			makePart({
				Name = "Piling",
				Size = Vector3.new(2.2, 14, 2.2),
				Position = c + Vector3.new(px, -1, pz),
				Color = Color3.fromRGB(55, 42, 32),
				Material = Enum.Material.Wood,
			}, islFolder)
		end
	end

	-- Biome Props (Trees / Crystals / Basalt Spikes)
	for i = 1, 5 do
		local tx = -42 + (i - 1) * 21
		local tz = -55 + ((i % 2) * 8)
		makePart({
			Name = "Trunk",
			Size = Vector3.new(2.6, 12, 2.6),
			Position = c + Vector3.new(tx, 14, tz),
			Color = if isl.id == 5 then Color3.fromRGB(28, 25, 23) else Color3.fromRGB(101, 67, 33),
		}, islFolder)
		makePart({
			Name = "Canopy",
			Shape = Enum.PartType.Ball,
			Size = Vector3.new(11, 8, 11),
			Position = c + Vector3.new(tx, 21, tz),
			Color = isl.grassColor,
			Material = if isl.id == 5 then Enum.Material.Neon else Enum.Material.LeafyGrass,
		}, islFolder)
	end

	-- SpawnLocation on Island 1
	if isl.id == 1 then
		local spawnLoc = Instance.new("SpawnLocation")
		spawnLoc.Anchored = true
		spawnLoc.Size = Vector3.new(12, 1, 12)
		spawnLoc.Position = c + Vector3.new(0, 6.5, 4)
		spawnLoc.BrickColor = BrickColor.new("Bright blue")
		spawnLoc.Neutral = true
		spawnLoc.Parent = islFolder
	end

	-- Quest NPC on left side of shore
	buildNpc(
		islFolder,
		c + Vector3.new(-28, 6, 4),
		isl.questNpc.name,
		"Quest NPC • " .. isl.name,
		isl.questNpc.color,
		"Talk (Quest)",
		"quest",
		isl.id
	)

	-- Shop Stall & Shop NPC on right side of shore
	makePart({
		Name = "ShopCanopy",
		Size = Vector3.new(16, 1.5, 10),
		Position = c + Vector3.new(28, 14, 4),
		Color = isl.shopNpc.color,
	}, islFolder)
	buildNpc(
		islFolder,
		c + Vector3.new(28, 6, 4),
		isl.shopNpc.name,
		"Shop & Rod Upgrades",
		isl.shopNpc.color,
		"Open Shop",
		"shop",
		isl.id
	)

	-- Travel Boat moored beside the pier
	local boat = makePart({
		Name = "TravelBoat",
		Size = Vector3.new(10, 3.5, 20),
		Position = c + Vector3.new(22, 1.5, 42),
		Color = Color3.fromRGB(241, 245, 249),
	}, islFolder)
	addOverheadLabel(boat, "Island Travel Boat", "Sail Between 5 Islands", isl.accentColor)
	local boatPrompt = Instance.new("ProximityPrompt")
	boatPrompt.ActionText = "Open Island Map"
	boatPrompt.ObjectText = "Travel Boat"
	boatPrompt.HoldDuration = 0
	boatPrompt.MaxActivationDistance = 16
	boatPrompt:SetAttribute("ActionType", "map")
	boatPrompt:SetAttribute("IslandId", isl.id)
	boatPrompt.Parent = boat
end

print("[Tactical Fishing Friends] Built 5-Island 3D World!")
