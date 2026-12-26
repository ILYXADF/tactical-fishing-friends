--!strict
-- Full Tactical Fishing Friends HUD, Shop, Quest, Inventory, Map & Controls (Roblox Client)

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local UserInputService = game:GetService("UserInputService")

local player = Players.LocalPlayer
local mouse = player:GetMouse()

local GameData = require(ReplicatedStorage:WaitForChild("Shared"):WaitForChild("GameData"))
local Remotes = ReplicatedStorage:WaitForChild("Remotes")
local GameAction = Remotes:WaitForChild("GameAction") :: RemoteEvent
local StateSync = Remotes:WaitForChild("StateSync") :: RemoteEvent
local BossSync = Remotes:WaitForChild("BossSync") :: RemoteEvent
local Notify = Remotes:WaitForChild("Notify") :: RemoteEvent

local state: any = nil
local activeModal: string? = nil
local shopTab = "weapons"

-- Build Root ScreenGui
local gui = Instance.new("ScreenGui")
gui.Name = "TFF_HUD"
gui.ResetOnSpawn = false
gui.Parent = player:WaitForChild("PlayerGui")

local function addCorner(inst: Instance, r: number)
	local c = Instance.new("UICorner")
	c.CornerRadius = UDim.new(0, r)
	c.Parent = inst
end

local function makeBtn(parent: Instance, text: string, size: UDim2, pos: UDim2, bg: Color3, onClick: () -> ()): TextButton
	local b = Instance.new("TextButton")
	b.Size = size
	b.Position = pos
	b.BackgroundColor3 = bg
	b.TextColor3 = Color3.new(1, 1, 1)
	b.Font = Enum.Font.GothamBold
	b.TextSize = 14
	b.Text = text
	b.Parent = parent
	addCorner(b, 8)
	b.MouseButton1Click:Connect(onClick)
	return b
end

-- TOP LEFT: Island & Gold Banner
local topLeft = Instance.new("Frame")
topLeft.Size = UDim2.fromOffset(270, 64)
topLeft.Position = UDim2.fromOffset(14, 14)
topLeft.BackgroundColor3 = Color3.fromRGB(9, 20, 36)
topLeft.BackgroundTransparency = 0.15
topLeft.Parent = gui
addCorner(topLeft, 10)

local islandLabel = Instance.new("TextLabel")
islandLabel.Size = UDim2.new(1, -16, 0, 28)
islandLabel.Position = UDim2.fromOffset(10, 6)
islandLabel.BackgroundTransparency = 1
islandLabel.Font = Enum.Font.GothamBold
islandLabel.TextSize = 18
islandLabel.TextXAlignment = Enum.TextXAlignment.Left
islandLabel.TextColor3 = Color3.new(1, 1, 1)
islandLabel.Text = "1. Starter Cove"
islandLabel.Parent = topLeft

local goldLabel = Instance.new("TextLabel")
goldLabel.Size = UDim2.new(1, -16, 0, 24)
goldLabel.Position = UDim2.fromOffset(10, 34)
goldLabel.BackgroundTransparency = 1
goldLabel.Font = Enum.Font.GothamBold
goldLabel.TextSize = 15
goldLabel.TextXAlignment = Enum.TextXAlignment.Left
goldLabel.TextColor3 = Color3.fromRGB(250, 204, 21)
goldLabel.Text = "Gold: 80g"
goldLabel.Parent = topLeft

-- TOP CENTER: Boss Health Bar
local bossBar = Instance.new("Frame")
bossBar.Size = UDim2.fromOffset(420, 56)
bossBar.Position = UDim2.new(0.5, -210, 0, 14)
bossBar.BackgroundColor3 = Color3.fromRGB(32, 10, 18)
bossBar.Visible = false
bossBar.Parent = gui
addCorner(bossBar, 10)

local bossTitle = Instance.new("TextLabel")
bossTitle.Size = UDim2.new(1, -16, 0, 22)
bossTitle.Position = UDim2.fromOffset(8, 4)
bossTitle.BackgroundTransparency = 1
bossTitle.Font = Enum.Font.GothamBold
bossTitle.TextSize = 15
bossTitle.TextColor3 = Color3.fromRGB(251, 113, 133)
bossTitle.Text = "GIANT SNAPPING BASS"
bossTitle.Parent = bossBar

local bossTrack = Instance.new("Frame")
bossTrack.Size = UDim2.new(1, -16, 0, 18)
bossTrack.Position = UDim2.fromOffset(8, 30)
bossTrack.BackgroundColor3 = Color3.fromRGB(15, 23, 42)
bossTrack.Parent = bossBar
addCorner(bossTrack, 6)

local bossFill = Instance.new("Frame")
bossFill.Size = UDim2.fromScale(1, 1)
bossFill.BackgroundColor3 = Color3.fromRGB(244, 63, 94)
bossFill.Parent = bossTrack
addCorner(bossFill, 6)

local bossHpText = Instance.new("TextLabel")
bossHpText.Size = UDim2.fromScale(1, 1)
bossHpText.BackgroundTransparency = 1
bossHpText.Font = Enum.Font.GothamBold
bossHpText.TextSize = 12
bossHpText.TextColor3 = Color3.new(1, 1, 1)
bossHpText.Text = "900 / 900"
bossHpText.Parent = bossTrack

-- TOP RIGHT: Quick Menu Buttons
local menuBar = Instance.new("Frame")
menuBar.Size = UDim2.fromOffset(332, 42)
menuBar.Position = UDim2.new(1, -346, 0, 14)
menuBar.BackgroundTransparency = 1
menuBar.Parent = gui

local openModal: (string) -> ()
local closeModal: () -> ()

makeBtn(menuBar, "Bag [I]", UDim2.fromOffset(78, 38), UDim2.fromOffset(0, 0), Color3.fromRGB(15, 34, 58), function() openModal("inventory") end)
makeBtn(menuBar, "Shop [B]", UDim2.fromOffset(78, 38), UDim2.fromOffset(84, 0), Color3.fromRGB(15, 34, 58), function() openModal("shop") end)
makeBtn(menuBar, "Quest [J]", UDim2.fromOffset(80, 38), UDim2.fromOffset(168, 0), Color3.fromRGB(15, 34, 58), function() openModal("quests") end)
makeBtn(menuBar, "Map [M]", UDim2.fromOffset(78, 38), UDim2.fromOffset(254, 0), Color3.fromRGB(15, 34, 58), function() openModal("map") end)

-- FISHING METER (BOTTOM CENTER)
local fishHud = Instance.new("Frame")
fishHud.Size = UDim2.fromOffset(360, 78)
fishHud.Position = UDim2.new(0.5, -180, 1, -162)
fishHud.BackgroundColor3 = Color3.fromRGB(9, 20, 36)
fishHud.Visible = false
fishHud.Parent = gui
addCorner(fishHud, 10)

local fishStatus = Instance.new("TextLabel")
fishStatus.Size = UDim2.new(1, -16, 0, 22)
fishStatus.Position = UDim2.fromOffset(8, 4)
fishStatus.BackgroundTransparency = 1
fishStatus.Font = Enum.Font.GothamBold
fishStatus.TextSize = 14
fishStatus.TextColor3 = Color3.fromRGB(250, 204, 21)
fishStatus.Text = "REELING..."
fishStatus.Parent = fishHud

local progTrack = Instance.new("Frame")
progTrack.Size = UDim2.new(1, -16, 0, 14)
progTrack.Position = UDim2.fromOffset(8, 30)
progTrack.BackgroundColor3 = Color3.fromRGB(30, 41, 59)
progTrack.Parent = fishHud
addCorner(progTrack, 5)
local progFill = Instance.new("Frame")
progFill.Size = UDim2.fromScale(0, 1)
progFill.BackgroundColor3 = Color3.fromRGB(74, 222, 128)
progFill.Parent = progTrack
addCorner(progFill, 5)

local tensTrack = Instance.new("Frame")
tensTrack.Size = UDim2.new(1, -16, 0, 14)
tensTrack.Position = UDim2.fromOffset(8, 50)
tensTrack.BackgroundColor3 = Color3.fromRGB(30, 41, 59)
tensTrack.Parent = fishHud
addCorner(tensTrack, 5)
local tensFill = Instance.new("Frame")
tensFill.Size = UDim2.fromScale(0, 1)
tensFill.BackgroundColor3 = Color3.fromRGB(251, 146, 60)
tensFill.Parent = tensTrack
addCorner(tensFill, 5)

-- BOTTOM LOADOUT BAR
local bottomBar = Instance.new("Frame")
bottomBar.Size = UDim2.fromOffset(440, 64)
bottomBar.Position = UDim2.new(0.5, -220, 1, -78)
bottomBar.BackgroundTransparency = 1
bottomBar.Parent = gui

local rodSlotBtn = makeBtn(bottomBar, "[1] Bamboo Rod\nLure: Basic Bait", UDim2.fromOffset(214, 60), UDim2.fromOffset(0, 0), Color3.fromRGB(14, 116, 144), function()
	GameAction:FireServer({ action = "set_slot", slot = "rod" })
end)
local gunSlotBtn = makeBtn(bottomBar, "[2] Glock 18\nAmmo: 15/15 [R]", UDim2.fromOffset(214, 60), UDim2.fromOffset(226, 0), Color3.fromRGB(30, 41, 59), function()
	GameAction:FireServer({ action = "set_slot", slot = "weapon" })
end)

-- TOAST LABEL
local toastLabel = Instance.new("TextLabel")
toastLabel.Size = UDim2.fromOffset(520, 38)
toastLabel.Position = UDim2.new(0.5, -260, 0, 80)
toastLabel.BackgroundColor3 = Color3.fromRGB(10, 22, 40)
toastLabel.TextColor3 = Color3.fromRGB(250, 204, 21)
toastLabel.Font = Enum.Font.GothamBold
toastLabel.TextSize = 14
toastLabel.Visible = false
toastLabel.Parent = gui
addCorner(toastLabel, 8)

local toastSeq = 0
local function showToast(msg: string)
	toastSeq += 1
	local mySeq = toastSeq
	toastLabel.Text = msg
	toastLabel.Visible = true
	task.delay(3.5, function()
		if toastSeq == mySeq then
			toastLabel.Visible = false
		end
	end)
end

-- MODAL WINDOW
local modal = Instance.new("Frame")
modal.Size = UDim2.fromOffset(660, 440)
modal.Position = UDim2.new(0.5, -330, 0.5, -220)
modal.BackgroundColor3 = Color3.fromRGB(11, 22, 41)
modal.Visible = false
modal.Parent = gui
addCorner(modal, 12)

local modalTitle = Instance.new("TextLabel")
modalTitle.Size = UDim2.new(1, -60, 0, 40)
modalTitle.Position = UDim2.fromOffset(16, 6)
modalTitle.BackgroundTransparency = 1
modalTitle.Font = Enum.Font.GothamBold
modalTitle.TextSize = 20
modalTitle.TextXAlignment = Enum.TextXAlignment.Left
modalTitle.TextColor3 = Color3.new(1, 1, 1)
modalTitle.Parent = modal

makeBtn(modal, "X", UDim2.fromOffset(34, 34), UDim2.new(1, -44, 0, 8), Color3.fromRGB(185, 28, 28), function()
	closeModal()
end)

local modalScroll = Instance.new("ScrollingFrame")
modalScroll.Size = UDim2.new(1, -24, 1, -60)
modalScroll.Position = UDim2.fromOffset(12, 50)
modalScroll.BackgroundTransparency = 1
modalScroll.CanvasSize = UDim2.fromOffset(0, 0)
modalScroll.AutomaticCanvasSize = Enum.AutomaticSize.Y
modalScroll.ScrollBarThickness = 6
modalScroll.Parent = modal

local layout = Instance.new("UIListLayout")
layout.Padding = UDim.new(0, 8)
layout.Parent = modalScroll

local function clearModalContent()
	for _, child in ipairs(modalScroll:GetChildren()) do
		if not child:IsA("UIListLayout") then
			child:Destroy()
		end
	end
end

local function addCard(title: string, desc: string, btnText: string?, btnColor: Color3?, onClick: (() -> ())?)
	local card = Instance.new("Frame")
	card.Size = UDim2.new(1, -12, 0, 68)
	card.BackgroundColor3 = Color3.fromRGB(19, 34, 58)
	card.Parent = modalScroll
	addCorner(card, 8)

	local t = Instance.new("TextLabel")
	t.Size = UDim2.new(1, -165, 0, 26)
	t.Position = UDim2.fromOffset(12, 8)
	t.BackgroundTransparency = 1
	t.Font = Enum.Font.GothamBold
	t.TextSize = 15
	t.TextXAlignment = Enum.TextXAlignment.Left
	t.TextColor3 = Color3.new(1, 1, 1)
	t.Text = title
	t.Parent = card

	local d = Instance.new("TextLabel")
	d.Size = UDim2.new(1, -165, 0, 26)
	d.Position = UDim2.fromOffset(12, 34)
	d.BackgroundTransparency = 1
	d.Font = Enum.Font.Gotham
	d.TextSize = 13
	d.TextXAlignment = Enum.TextXAlignment.Left
	d.TextColor3 = Color3.fromRGB(148, 163, 184)
	d.Text = desc
	d.Parent = card

	if btnText and onClick then
		makeBtn(card, btnText, UDim2.fromOffset(140, 38), UDim2.new(1, -150, 0.5, -19), btnColor or Color3.fromRGB(14, 165, 233), onClick)
	end
end

local function renderModal()
	if not activeModal or not state then
		return
	end
	clearModalContent()

	if activeModal == "inventory" then
		modalTitle.Text = "Inventory — " .. tostring(state.gold) .. "g (" .. tostring(#state.fishBag) .. " Fish)"
		addCard("Sell Fish", "Quickly sell caught fish for Gold.", "Sell Non-Quest", Color3.fromRGB(16, 185, 129), function()
			GameAction:FireServer({ action = "sell_all_non_quest" })
		end)
		addCard("Sell Everything", "Sell all fish including quest fish.", "Sell All", Color3.fromRGB(217, 119, 6), function()
			GameAction:FireServer({ action = "sell_all" })
		end)
		for _, lureId in ipairs(state.ownedLures) do
			local l = GameData.getLure(lureId)
			local eq = state.equippedLure == l.id
			addCard(l.name .. (if l.isBossLure then " [BOSS LURE]" else ""), l.desc, if eq then "Equipped" else "Equip", if eq then Color3.fromRGB(51, 65, 85) else Color3.fromRGB(14, 165, 233), function()
				GameAction:FireServer({ action = "equip_lure", itemId = l.id })
			end)
		end
	elseif activeModal == "shop" then
		modalTitle.Text = "Island Shop — " .. tostring(state.gold) .. "g"
		local tabRow = Instance.new("Frame")
		tabRow.Size = UDim2.new(1, -12, 0, 38)
		tabRow.BackgroundTransparency = 1
		tabRow.Parent = modalScroll
		makeBtn(tabRow, "Weapons", UDim2.fromOffset(145, 34), UDim2.fromOffset(0, 0), if shopTab == "weapons" then Color3.fromRGB(2, 132, 199) else Color3.fromRGB(30, 41, 59), function() shopTab = "weapons"; renderModal() end)
		makeBtn(tabRow, "Rods & Upgrades", UDim2.fromOffset(165, 34), UDim2.fromOffset(152, 0), if shopTab == "rods" then Color3.fromRGB(2, 132, 199) else Color3.fromRGB(30, 41, 59), function() shopTab = "rods"; renderModal() end)
		makeBtn(tabRow, "Lures", UDim2.fromOffset(145, 34), UDim2.fromOffset(324, 0), if shopTab == "lures" then Color3.fromRGB(2, 132, 199) else Color3.fromRGB(30, 41, 59), function() shopTab = "lures"; renderModal() end)

		if shopTab == "weapons" then
			for _, w in ipairs(GameData.WEAPONS) do
				local owned = table.find(state.ownedWeapons, w.id) ~= nil
				local eq = state.equippedWeapon == w.id
				local lbl = if eq then "Equipped" elseif owned then "Equip" else ("Buy " .. tostring(w.cost) .. "g")
				addCard("Tier " .. tostring(w.tier) .. ": " .. w.name, w.desc .. " (DMG " .. tostring(w.damage) .. ")", lbl, if eq then Color3.fromRGB(51, 65, 85) else Color3.fromRGB(14, 165, 233), function()
					GameAction:FireServer({ action = "buy_weapon", itemId = w.id })
				end)
			end
		elseif shopTab == "rods" then
			local cur = GameData.getEffectiveRodStats(state.equippedRod, state.rodUpgrades)
			for _, statKey in ipairs({ "castDistance", "lineStrength", "reelSpeed" }) do
				local cfg = (GameData.ROD_UPGRADES.stats :: any)[statKey]
				local lvl = cur.levels[statKey] or 0
				local cost = GameData.getUpgradeCost(statKey, lvl, cur.rod.tier)
				addCard(
					"Upgrade " .. cur.rod.name .. ": " .. cfg.label .. " (Lv " .. tostring(lvl) .. "/5)",
					cfg.desc,
					if cost then ("Upgrade " .. tostring(cost) .. "g") else "MAXED",
					if cost then Color3.fromRGB(16, 185, 129) else Color3.fromRGB(51, 65, 85),
					function()
						GameAction:FireServer({ action = "upgrade_rod", statKey = statKey })
					end
				)
			end
			for _, r in ipairs(GameData.RODS) do
				local owned = table.find(state.ownedRods, r.id) ~= nil
				local eq = state.equippedRod == r.id
				local lbl = if eq then "Equipped" elseif owned then "Equip" else ("Buy " .. tostring(r.cost) .. "g")
				addCard("Tier " .. tostring(r.tier) .. ": " .. r.name, r.desc, lbl, if eq then Color3.fromRGB(51, 65, 85) else Color3.fromRGB(14, 165, 233), function()
					GameAction:FireServer({ action = "buy_rod", itemId = r.id })
				end)
			end
		elseif shopTab == "lures" then
			for _, l in ipairs(GameData.LURES) do
				if not l.isBossLure then
					local owned = table.find(state.ownedLures, l.id) ~= nil
					local eq = state.equippedLure == l.id
					local lbl = if eq then "Equipped" elseif owned then "Equip" else ("Buy " .. tostring(l.cost) .. "g")
					addCard(l.name, l.desc, lbl, if eq then Color3.fromRGB(51, 65, 85) else Color3.fromRGB(14, 165, 233), function()
						GameAction:FireServer({ action = "buy_lure", itemId = l.id })
					end)
				end
			end
		end
	elseif activeModal == "quests" then
		local isl = GameData.getIsland(state.islandId)
		local qNpc = isl.questNpc
		local status = state.quests[isl.id] or "not_started"
		local have = 0
		for _, f in ipairs(state.fishBag) do
			if f.fishId == qNpc.questFishId then
				have += 1
			end
		end
		modalTitle.Text = qNpc.name .. " — " .. isl.name
		local btnLabel = if status == "not_started" then "Accept Quest" elseif status == "active" then ("Turn In (" .. tostring(have) .. "/" .. tostring(qNpc.questCount) .. ")") else "Equip Boss Lure"
		addCard(qNpc.name .. " (" .. qNpc.title .. ")", qNpc.greeting, btnLabel, Color3.fromRGB(234, 179, 8), function()
			if status == "not_started" then
				GameAction:FireServer({ action = "quest_accept" })
			elseif status == "active" then
				GameAction:FireServer({ action = "quest_turn_in" })
			else
				GameAction:FireServer({ action = "equip_lure", itemId = qNpc.rewardLureId })
			end
		end)
	elseif activeModal == "map" then
		modalTitle.Text = "Island Travel Map (5 Islands)"
		for _, isl in ipairs(GameData.ISLANDS) do
			local locked = isl.id > state.unlockedIsland
			local current = isl.id == state.islandId
			local btnTxt = if current then "Here" elseif locked then "Locked" else "Sail Here"
			addCard(
				tostring(isl.id) .. ". " .. isl.name .. " — Boss: " .. isl.boss.name,
				isl.subtitle .. " • Bounty: " .. tostring(isl.boss.bountyGold) .. "g",
				btnTxt,
				if current or locked then Color3.fromRGB(51, 65, 85) else Color3.fromRGB(14, 165, 233),
				function()
					if not current and not locked then
						GameAction:FireServer({ action = "travel", islandId = isl.id })
						closeModal()
					end
				end
			)
		end
	end
end

openModal = function(kind: string)
	if activeModal == kind then
		closeModal()
		return
	end
	activeModal = kind
	modal.Visible = true
	renderModal()
end

closeModal = function()
	activeModal = nil
	modal.Visible = false
end

-- Remote Listeners
StateSync.OnClientEvent:Connect(function(newState)
	state = newState
	local isl = GameData.getIsland(state.islandId)
	local rod = GameData.getRod(state.equippedRod)
	local lure = GameData.getLure(state.equippedLure)
	local w = GameData.getWeapon(state.equippedWeapon)

	islandLabel.Text = tostring(isl.id) .. ". " .. isl.name
	goldLabel.Text = "Gold: " .. tostring(state.gold) .. "g"

	rodSlotBtn.Text = "[1] " .. rod.name .. "\nLure: " .. lure.name
	rodSlotBtn.BackgroundColor3 = if state.activeSlot == "rod" then Color3.fromRGB(14, 116, 144) else Color3.fromRGB(30, 41, 59)
	gunSlotBtn.Text = "[2] " .. w.name .. "\n" .. (if state.reloading then "RELOADING..." else ("Ammo: " .. tostring(state.ammo) .. "/" .. tostring(w.magSize) .. " [R]"))
	gunSlotBtn.BackgroundColor3 = if state.activeSlot == "weapon" then Color3.fromRGB(185, 28, 28) else Color3.fromRGB(30, 41, 59)

	if state.fishing and (state.fishing.state == "biting" or state.fishing.state == "reeling" or state.fishing.state == "boss_hooked") then
		fishHud.Visible = true
		fishStatus.Text = if state.fishing.state == "biting" then "BITE! HOLD LEFT-CLICK!" elseif state.fishing.state == "boss_hooked" then "BOSS HOOKED! REEL TO STAGGER!" else ("REELING: " .. tostring(state.fishing.fishName or "Fish"))
		progFill.Size = UDim2.fromScale(math.clamp(state.fishing.progress / 100, 0, 1), 1)
		tensFill.Size = UDim2.fromScale(math.clamp(state.fishing.tension / 100, 0, 1), 1)
		tensFill.BackgroundColor3 = if state.fishing.tension > 72 then Color3.fromRGB(244, 63, 94) else Color3.fromRGB(251, 146, 60)
	else
		fishHud.Visible = false
	end

	if activeModal then
		renderModal()
	end
end)

BossSync.OnClientEvent:Connect(function(b)
	if b.cleared then
		bossBar.Visible = false
		return
	end
	bossBar.Visible = true
	bossTitle.Text = string.upper(b.name) .. (if b.staggered then "  [STAGGERED +50% DMG]" else "")
	local frac = math.clamp(b.hp / math.max(1, b.maxHp), 0, 1)
	bossFill.Size = UDim2.fromScale(frac, 1)
	bossHpText.Text = tostring(b.hp) .. " / " .. tostring(b.maxHp)
end)

Notify.OnClientEvent:Connect(function(data)
	if data.openModal then
		openModal(data.openModal)
	elseif data.text then
		showToast(data.text)
	end
end)

-- Input Controls
UserInputService.InputBegan:Connect(function(input, gp)
	if gp then
		return
	end
	if input.KeyCode == Enum.KeyCode.One then
		GameAction:FireServer({ action = "set_slot", slot = "rod" })
	elseif input.KeyCode == Enum.KeyCode.Two then
		GameAction:FireServer({ action = "set_slot", slot = "weapon" })
	elseif input.KeyCode == Enum.KeyCode.Q and state then
		GameAction:FireServer({ action = "set_slot", slot = if state.activeSlot == "rod" then "weapon" else "rod" })
	elseif input.KeyCode == Enum.KeyCode.R then
		GameAction:FireServer({ action = "reload" })
	elseif input.KeyCode == Enum.KeyCode.I then
		openModal("inventory")
	elseif input.KeyCode == Enum.KeyCode.B then
		openModal("shop")
	elseif input.KeyCode == Enum.KeyCode.J then
		openModal("quests")
	elseif input.KeyCode == Enum.KeyCode.M then
		openModal("map")
	elseif input.KeyCode == Enum.KeyCode.Escape then
		closeModal()
	elseif input.UserInputType == Enum.UserInputType.MouseButton1 then
		if activeModal or not state then
			return
		end
		if state.activeSlot == "weapon" then
			GameAction:FireServer({ action = "shoot", targetPos = mouse.Hit.Position })
		elseif state.fishing then
			GameAction:FireServer({ action = "set_reeling", reeling = true })
		else
			GameAction:FireServer({ action = "cast", targetPos = mouse.Hit.Position })
		end
	elseif input.UserInputType == Enum.UserInputType.MouseButton2 then
		if not activeModal and state then
			GameAction:FireServer({ action = "shoot", targetPos = mouse.Hit.Position })
		end
	end
end)

UserInputService.InputEnded:Connect(function(input)
	if input.UserInputType == Enum.UserInputType.MouseButton1 then
		GameAction:FireServer({ action = "set_reeling", reeling = false })
	end
end)
