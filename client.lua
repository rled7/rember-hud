-- Rember HUD — client (FiveM), standalone.
-- Reads native player stats every tick, merges any custom values pushed in by
-- other resources, and streams them to the component-based NUI. No framework
-- dependency: hunger/thirst/etc. are just values any script can set.
--
--   -- from a framework or your own status script:
--   exports['rember-hud']:SetValue('hunger', 82.5)
--   exports['rember-hud']:SetValues({ hunger = 82.5, thirst = 60, stress = 15 })

local custom = { hunger = 100.0, thirst = 100.0 }  -- defaults until something feeds them
local visible = true

-- Public API for other resources -------------------------------------------
function SetValue(key, value)
  custom[key] = value + 0.0
end
function SetValues(tbl)
  for k, v in pairs(tbl or {}) do custom[k] = v + 0.0 end
end
function SetHudVisible(state)
  visible = state and true or false
  SendNUIMessage({ action = 'visible', visible = visible })
end
exports('SetValue', SetValue)
exports('SetValues', SetValues)
exports('SetHudVisible', SetHudVisible)

-- Push the component config to the UI (build step). --------------------------
local function sendConfig()
  -- Load this player's saved gauge layout, if any (set via /hudedit).
  local layout = {}
  local raw = GetResourceKvpString('rember-hud:layout')
  if raw then
    local ok, decoded = pcall(json.decode, raw)
    if ok and type(decoded) == 'table' then layout = decoded end
  end
  SendNUIMessage({
    action = 'config',
    components = Config.Components,
    position = Config.Position,
    speedUnit = Config.SpeedUnit,
    theme = Config.Theme,
    scale = Config.Scale,
    layout = layout,
  })
end

local function clamp(v, lo, hi)
  if v < lo then return lo elseif v > hi then return hi else return v end
end

-- Native reads --------------------------------------------------------------
local function nativeValues()
  local ped = PlayerPedId()
  local player = PlayerId()

  local hp = GetEntityHealth(ped)
  local health = hp <= 100 and 0.0 or clamp((hp - 100) / 100 * 100, 0, 100)

  local inVehicle = IsPedInAnyVehicle(ped, false)
  local speed = 0.0
  if inVehicle then
    local veh = GetVehiclePedIsIn(ped, false)
    local mps = GetEntitySpeed(veh)
    speed = Config.SpeedUnit == 'kmh' and (mps * 3.6) or (mps * 2.236936)
  end

  -- Oxygen only matters underwater; full otherwise. (Sample gauge, off by default.)
  local oxygen = 100.0
  if IsPedSwimmingUnderWater(ped) then
    oxygen = clamp(GetPlayerUnderwaterTimeRemaining(player) * 10.0, 0, 100)
  end

  return {
    health  = health,
    armor   = clamp(GetPedArmour(ped) + 0.0, 0, 100),
    stamina = clamp(GetPlayerSprintStaminaRemaining(player) + 0.0, 0, 100),
    voice   = NetworkIsPlayerTalking(player) and 100.0 or 0.0,
    oxygen  = oxygen,
    speed   = math.floor(speed + 0.5),
    inVehicle = inVehicle,
  }
end

CreateThread(function()
  Wait(250)          -- let the UI load before first config
  sendConfig()
  while true do
    if visible then
      local values = nativeValues()
      for k, v in pairs(custom) do values[k] = v end
      SendNUIMessage({ action = 'update', values = values })
    end
    Wait(Config.UpdateMs)
  end
end)

AddEventHandler('onClientResourceStart', function(name)
  if name == GetCurrentResourceName() then sendConfig() end
end)

RegisterCommand('hud', function()
  SetHudVisible(not visible)
end, false)

-- Layout editor: drag gauges anywhere, saved per-player. ---------------------
local editing = false

RegisterCommand('hudedit', function()
  editing = not editing
  SetNuiFocus(editing, editing)   -- give the cursor so gauges can be dragged
  SendNUIMessage({ action = 'edit', on = editing })
end, false)

RegisterCommand('hudreset', function()
  SendNUIMessage({ action = 'resetLayout' })
end, false)

-- NUI closed edit mode itself (Esc) — release focus.
RegisterNUICallback('editClosed', function(_, cb)
  editing = false
  SetNuiFocus(false, false)
  cb('ok')
end)

-- Persist the dragged layout to per-client storage.
RegisterNUICallback('saveLayout', function(data, cb)
  if data and data.layout then
    SetResourceKvp('rember-hud:layout', json.encode(data.layout))
  end
  cb('ok')
end)

RegisterNUICallback('resetLayout', function(_, cb)
  DeleteResourceKvp('rember-hud:layout')
  cb('ok')
end)
