# Rember HUD

A **white-label, component-based HUD framework** for FiveM (and RedM). Every
metric is just a data value; every gauge is a swappable component. Reskin,
rearrange, and restyle the entire HUD from one settings file — the design
flexibility *is* the product.

> **Standalone.** No framework dependency — runs on QBCore, ESX, qbox, and
> custom servers. Native stats (health, armor, stamina, voice, speed) are read
> automatically; anything else (hunger, thirst, stress, …) is a value any
> resource can feed in.

![The component library — all six gauge styles at once](docs/catalog.png)

## The idea: sell the framework, ship the designs

Buyers don't want *a* HUD — they want *their* HUD. So this ships as a kit:

- **Six gauge styles** in the box: `radial`, `segment` (segmented ring), `bar`,
  `vbar` (vertical), `pill`, and `text`. Any metric can use any style.
- **Everything is a toggle.** Each component has `enabled = true/false` and a
  `style`. A clean demo set ships enabled; extra sample gauges ship
  present-but-`enabled = false`, so switching a look on is a one-word change.
- **White-label theming.** Accent color, position, scale, and panel opacity live
  in one `Config.Theme` block — rebrand it in seconds.

Restyling a metric is a single edit:

```lua
{ enabled = true, key = 'hunger', style = 'segment', ... }  -- → change 'segment'
{ enabled = true, key = 'hunger', style = 'vbar',    ... }  -- to 'vbar', done.
```

## Preview it right now (no server needed)

The UI runs in a browser exactly as it does in-game (both are CEF/Chromium):

```bash
cd html && python3 -m http.server 8066
```

Opened directly, it enters **DEV mode**: it enables *every* style and animates
simulated values, so the preview doubles as the design catalog / Tebex demo. A
toolbar lets you toggle a vehicle (speedometer), take damage, and reset.

## Move gauges anywhere (in-game layout editor)

Players don't all want the HUD in the same corner — so they don't have to be.

- Run **`/hudedit`** → every gauge gets a drag handle. Drag each one anywhere on
  screen (clear a corner for something else, spread them out, stack them —
  whatever). Run `/hudedit` again (or press **Esc**) to save.
- The layout is **saved per-player** (via `SetResourceKvp`), so it survives
  reconnects. **`/hudreset`** restores the defaults.
- Try it in the browser preview too: the **Edit layout** / **Reset layout**
  buttons in the DEV toolbar do the same thing (persisted to `localStorage`).

![The drag-to-place layout editor](docs/editor.png)

## Install (FiveM)

1. Drop the folder into `resources/` (e.g. `resources/[hud]/rember-hud`).
2. `ensure rember-hud` in `server.cfg`.
3. Commands: **`/hud`** show/hide · **`/hudedit`** move gauges · **`/hudreset`**
   restore default layout.

## Feed it data from any resource

Native stats are automatic. For custom stats, push values from anywhere — a
framework, a status script, your own resource:

```lua
exports['rember-hud']:SetValue('hunger', 82.5)
exports['rember-hud']:SetValues({ hunger = 82.5, thirst = 60, stress = 15 })
exports['rember-hud']:SetHudVisible(false)   -- hide/show
```

The component's `key` is just the value name — define a component for `stress`,
push a `stress` value, and it renders. No wiring beyond that.

## The component library

| style | look | good for |
|---|---|---|
| `radial` | round ring gauge | health, armor, core stats |
| `segment` | segmented ring (ticks light up) | hunger, thirst — a distinct RP look |
| `bar` | horizontal bar + number | stamina, any 0–100 value |
| `vbar` | vertical bar | compact clusters (stress, stamina) |
| `pill` | icon + number pill | voice, on/off-ish indicators |
| `text` | big number + unit | speedometer |

Per-component flags: `hideAtZero`, `hideAtFull`, `vehicleOnly`, and `segments`
(tick count for `segment`).

## How it works (NUI ↔ Lua bridge)

- `client.lua` sends `{action='config', components, theme, scale}` once to build
  the HUD, then streams `{action='update', values}` every `Config.UpdateMs`.
- `html/script.js` builds one DOM component per **enabled** config entry and
  updates only the values each tick. The `key → style` mapping is the whole API.
- The `html/` UI is game-agnostic, so it ports to **RedM** unchanged — only the
  manifest (`game 'rdr3'`) and native reads differ.

## Design notes

- **Data-driven, not hard-coded.** The UI knows nothing about "health" — it
  renders whatever components the config declares against whatever values arrive.
  That's what makes it white-labelable and lets any script feed it.
- **Shared ring geometry.** `radial` and `segment` use the same angle math
  (degrees clockwise from 12 o'clock) so gauges stay visually consistent.
- **Verified in-browser via the DevTools Protocol:** all six styles build for a
  given config, segmented rings light the correct number of ticks, values update
  live, and there are no console errors.

## License

MIT (your code). No third-party runtime libraries.
