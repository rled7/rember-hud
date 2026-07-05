// Rember HUD — component renderer / white-label kit.
// Lua sends {action:"config", components, theme, scale,...} once to build the
// HUD, then {action:"update", values} every tick. Each component maps a data
// `key` to one of six display styles. The library is the product: buyers toggle
// `enabled` and swap `style` in config.lua — no UI code changes.

const SVGNS = 'http://www.w3.org/2000/svg';
const RING_R = 25, RING_C = 2 * Math.PI * RING_R, RING_CX = 29, RING_CY = 29;

const hud = document.getElementById('hud');
const DEV = !location.hostname.startsWith('cfx-nui-');

let comps = [];
let speedUnit = 'mph';

const clampFrac = (v, max) => Math.max(0, Math.min(1, (v || 0) / (max || 100)));

// ring geometry (angle = degrees clockwise from 12 o'clock)
function ptOnRing(deg) {
  const a = (deg * Math.PI) / 180;
  return { x: RING_CX + RING_R * Math.sin(a), y: RING_CY - RING_R * Math.cos(a) };
}
function segArc(start, size) {
  const a = ptOnRing(start), b = ptOnRing(start + size);
  return `M ${a.x.toFixed(2)} ${a.y.toFixed(2)} A ${RING_R} ${RING_R} 0 ${size > 180 ? 1 : 0} 1 ${b.x.toFixed(2)} ${b.y.toFixed(2)}`;
}
const svgEl = (name, attrs) => {
  const e = document.createElementNS(SVGNS, name);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  return e;
};

// ---- theme + build -------------------------------------------------------
function applyTheme(theme = {}, scale) {
  const root = document.documentElement.style;
  if (theme.accent) root.setProperty('--accent', theme.accent);
  if (theme.panelAlpha != null) root.setProperty('--panel-alpha', String(theme.panelAlpha));
  if (scale) root.setProperty('--scale', String(scale));
}

function build(config) {
  applyTheme(config.theme, config.scale);
  hud.innerHTML = '';
  hud.className = `hud pos-${config.position || 'bottom-left'}`;
  speedUnit = config.speedUnit || 'mph';
  comps = (config.components || [])
    .filter((c) => c.enabled !== false)
    .sort((a, b) => (a.order || 0) - (b.order || 0))
    .map(makeComponent);
}

const BUILDERS = { radial: makeRadial, segment: makeSegment, bar: makeBar, vbar: makeVbar, pill: makePill, text: makeText };
function makeComponent(def) { return (BUILDERS[def.style] || makeBar)(def); }

function makeRadial(def) {
  const el = document.createElement('div'); el.className = 'comp comp-radial';
  const svg = svgEl('svg', { viewBox: '0 0 58 58' });
  svg.append(svgEl('circle', { class: 'track', cx: RING_CX, cy: RING_CY, r: RING_R }));
  const value = svgEl('circle', { class: 'value', cx: RING_CX, cy: RING_CY, r: RING_R, stroke: def.color });
  value.style.strokeDasharray = String(RING_C); value.style.strokeDashoffset = String(RING_C);
  svg.append(value);
  const icon = document.createElement('div'); icon.className = 'icon'; icon.textContent = def.icon || '';
  el.append(svg, icon); hud.appendChild(el);
  return { def, el, refs: { value } };
}

function makeSegment(def) {
  const n = def.segments || 10, gap = 6, span = 360 / n;
  const el = document.createElement('div'); el.className = 'comp comp-segment';
  const svg = svgEl('svg', { viewBox: '0 0 58 58' });
  const segs = [];
  for (let i = 0; i < n; i++) {
    const p = svgEl('path', { class: 'seg', d: segArc(i * span + gap / 2, span - gap), stroke: 'rgba(255,255,255,0.16)' });
    svg.appendChild(p); segs.push(p);
  }
  const icon = document.createElement('div'); icon.className = 'icon'; icon.textContent = def.icon || '';
  el.append(svg, icon); hud.appendChild(el);
  return { def, el, refs: { segs, n } };
}

function makeBar(def) {
  const el = document.createElement('div'); el.className = 'comp comp-bar';
  el.innerHTML = `<div class="bar-top"><span class="icon">${def.icon || ''}</span><span class="num">0</span></div>` +
    `<div class="bar-track"><div class="bar-fill"></div></div>`;
  const fill = el.querySelector('.bar-fill'); fill.style.background = def.color;
  hud.appendChild(el);
  return { def, el, refs: { fill, num: el.querySelector('.num') } };
}

function makeVbar(def) {
  const el = document.createElement('div'); el.className = 'comp comp-vbar';
  el.innerHTML = `<div class="vbar-track"><div class="vbar-fill"></div></div><span class="icon">${def.icon || ''}</span>`;
  const fill = el.querySelector('.vbar-fill'); fill.style.background = def.color;
  hud.appendChild(el);
  return { def, el, refs: { fill } };
}

function makePill(def) {
  const el = document.createElement('div'); el.className = 'comp comp-pill';
  el.innerHTML = `<span class="dot"></span><span class="icon">${def.icon || ''}</span><span class="num">0</span>`;
  el.querySelector('.dot').style.background = def.color;
  hud.appendChild(el);
  return { def, el, refs: { num: el.querySelector('.num') } };
}

function makeText(def) {
  const el = document.createElement('div'); el.className = 'comp comp-text';
  el.innerHTML = `<div class="num" style="color:${def.color}">0</div><div class="unit"></div>`;
  hud.appendChild(el);
  return { def, el, refs: { num: el.querySelector('.num'), unit: el.querySelector('.unit') } };
}

// ---- update --------------------------------------------------------------
function update(values) {
  for (const c of comps) {
    const { def, el, refs } = c;
    const v = values[def.key] ?? 0;
    let hide = false;
    if (def.vehicleOnly && !values.inVehicle) hide = true;
    if (def.hideAtFull && v >= (def.max || 100)) hide = true;
    if (def.hideAtZero && v <= 0) hide = true;
    el.classList.toggle('comp-hidden', hide);
    if (hide) continue;

    const frac = clampFrac(v, def.max);
    switch (def.style) {
      case 'radial': refs.value.style.strokeDashoffset = String(RING_C * (1 - frac)); break;
      case 'segment': {
        const lit = Math.round(frac * refs.n);
        refs.segs.forEach((p, i) => p.setAttribute('stroke', i < lit ? def.color : 'rgba(255,255,255,0.16)'));
        break;
      }
      case 'bar': refs.fill.style.width = `${frac * 100}%`; refs.num.textContent = Math.round(v); break;
      case 'vbar': refs.fill.style.height = `${frac * 100}%`; break;
      case 'pill': refs.num.textContent = Math.round(v); break;
      default: refs.num.textContent = Math.round(v); refs.unit.textContent = speedUnit;
    }
  }
}

// ---- message channel -----------------------------------------------------
window.addEventListener('message', (e) => {
  const d = e.data || {};
  if (d.action === 'config') build(d);
  else if (d.action === 'update') update(d.values || {});
  else if (d.action === 'visible') hud.classList.toggle('hud-hidden', !d.visible);
});

// ---- dev showcase (enables every style so the preview is the catalog) -----
if (DEV) {
  document.documentElement.style.background = 'radial-gradient(1100px 650px at 30% 70%, #241c15, #100c09)';
  document.getElementById('devbar').classList.remove('hidden');
  build({
    position: 'bottom-left', speedUnit: 'mph', theme: { accent: '#c8702f', panelAlpha: 0.55 }, scale: 1.1,
    components: [
      { key: 'health',  style: 'radial',  icon: '❤',  color: '#e4544a', max: 100, order: 1 },
      { key: 'armor',   style: 'radial',  icon: '🛡',  color: '#4f83cc', max: 100, order: 2 },
      { key: 'hunger',  style: 'segment', icon: '🍔', color: '#e0a341', max: 100, order: 3, segments: 10 },
      { key: 'thirst',  style: 'segment', icon: '💧', color: '#3fb0e0', max: 100, order: 4, segments: 10 },
      { key: 'oxygen',  style: 'radial',  icon: '🫁', color: '#7fd0e0', max: 100, order: 5 },
      { key: 'stress',  style: 'vbar',    icon: '🧠', color: '#b072d0', max: 100, order: 6 },
      { key: 'stamina', style: 'bar',     icon: '⚡', color: '#f0c04a', max: 100, order: 7 },
      { key: 'voice',   style: 'pill',    icon: '🎤', color: '#4fd18b', max: 100, order: 8 },
      { key: 'speed',   style: 'text',    icon: '',   color: '#f4efe7', max: 220, order: 9, vehicleOnly: true },
    ],
  });
  const sim = { health: 100, armor: 65, hunger: 100, thirst: 100, oxygen: 80, stress: 40, stamina: 100, voice: 90, speed: 0, inVehicle: true };
  let t = 0;
  document.querySelectorAll('.devbar button').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.act === 'vehicle') sim.inVehicle = !sim.inVehicle;
    if (b.dataset.act === 'damage') sim.health = Math.max(0, sim.health - 20);
    if (b.dataset.act === 'reset') Object.assign(sim, { health: 100, armor: 65, inVehicle: true });
  }));
  setInterval(() => {
    t += 0.1;
    sim.hunger = 60 + 40 * Math.abs(Math.sin(t * 0.3));
    sim.thirst = 45 + 45 * Math.abs(Math.cos(t * 0.22));
    sim.stamina = 30 + 70 * Math.abs(Math.sin(t * 0.8));
    sim.stress = 20 + 60 * Math.abs(Math.sin(t * 0.15));
    sim.voice = Math.sin(t * 2) > 0.4 ? 100 : 0;
    sim.speed = sim.inVehicle ? Math.min(180, sim.speed + 4) : Math.max(0, sim.speed - 12);
    update(sim);
  }, 120);
}
