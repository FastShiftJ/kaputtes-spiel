// Spiellogik ohne Grafik, Ton oder DOM. Läuft im Browser und im Test (Node) identisch.
// Alles ist zeitschrittfest (60 Schritte pro Sekunde) und ohne Zufall.
import { textWidth } from './font.js';

export const T = 16, COLS = 30, ROWS = 17, W = 480, H = 272;
export const PW = 10, PH = 14;
export const MENU_W = 104, MENU_H = 62;
export const SLIDER_W = 116, SLIDER_H = 26;
export const PANEL_W = 176, PANEL_ROW = 20, PANEL_HEAD = 12;

const G = 0.25, MAXFALL = 5.2;
const COYOTE = 7, BUFFER = 7, CORNER = 5;
const HEART_HOLD = 32, HEART_GONE = 150;
const EPS = 0.001;

/* ---------- Level vorbereiten ---------- */

export function compile(def) {
  const map = def.map;
  const L = { ...def, grid: map.map(r => r.split('')), coins: [], plates: [], start: null, goal: null, beetle: null };
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const ch = L.grid[r][c], x = c * T, y = r * T;
    if (ch === 'S') L.start = { x: x + 3, y: y + T - PH };
    else if (ch === 'G') L.goal = { x: x + 2, y: y - 6, w: 12, h: 22 };
    else if (ch === 'B') L.beetle = { x: x + 2, y: y + 2, w: 12, h: 12 };
    else if (ch === 'o') L.coins.push({ x: x + 3, y: y + 3, w: 10, h: 10 });
    else if (ch === 'P' || ch === 'Q') L.plates.push({ x: x + 1, y: y + 10, w: 14, h: 6, door: ch === 'P' ? 0 : 1, up: false });
    else if (ch === 'p') L.plates.push({ x: x + 1, y, w: 14, h: 6, door: 0, up: true });
    else continue;
    L.grid[r][c] = '.';
  }
  // Ein Käfer, eine Münze oder ein Schalter darf in einer fehlenden Textur stecken.
  for (const [c, r] of def.hide || []) L.grid[r][c] = '?';
  if (def.dev) L.goal = { x: def.dev.x - 11, y: def.dev.y - 11, w: 22, h: 24 };
  return L;
}

export function createSim(L, opt = {}) {
  const vars = {};
  for (const v of L.vars || []) vars[v.key] = v.init;
  const s = {
    L, fixed: !!opt.fixed, margin: opt.margin || 0,
    t: 0, done: false, dead: false, beetle: !!opt.beetle,
    coins: 0, p: [newPlayer(L.start.x, L.start.y, 1, false)], cloned: false,
    hearts: (L.hearts?.at || []).map(() => 0),
    menu: L.menu ? { open: false, x: L.menu.x, y: L.menu.y, tx: L.menu.x, ty: L.menu.y } : null,
    slider: L.slider ? L.slider.init || 0 : 0,
    lifts: (L.lifts || []).map(l => l.y0 + (l.y1 - l.y0) * (L.slider?.init || 0)),
    vars, plats: (L.plats || []).map(p => platTarget(p, vars)),
    doors: [0, 0], patches: [], dyn: [], ev: [],
  };
  s.dyn = buildDyn(s, []);
  return s;
}

function newPlayer(x, y, g, mirror) {
  return { x, y, vx: 0, vy: 0, g, mirror, ground: false, coy: 0, buf: 0, jumping: false, wall: 0, lock: 0, face: mirror ? -1 : 1, ride: null, flips: 0 };
}

export function cloneSim(s) {
  return {
    ...s, p: s.p.map(p => ({ ...p })), hearts: s.hearts.slice(), menu: s.menu && { ...s.menu },
    lifts: s.lifts.slice(), vars: { ...s.vars }, plats: s.plats.map(p => ({ ...p })), doors: s.doors.slice(),
    patches: s.patches.map(p => ({ ...p })), ev: [],
  };
}

/* ---------- Bewegliche Anzeige- und Menüteile ---------- */

export function scoreText(s) {
  const n = 1 + popcount(s.coins) * (s.L.score?.digits ?? 3);
  return s.L.score.text || 'PUNKTE 1' + '0'.repeat(n - 1);
}
const popcount = n => { let c = 0; while (n) { c += n & 1; n >>= 1; } return c; };

const smooth = u => (1 - Math.cos(u * Math.PI * 2)) / 2;
export function namePos(L, t) {
  const n = L.name_, k = smooth(((t + (n.off || 0)) % n.period) / n.period);
  return { x: n.x + (n.dx || 0) * k, y: n.y + (n.dy || 0) * k };
}
export function barWidth(L, t) {
  const b = L.bar, k = t % (b.grow + b.hold + 40);
  if (k < b.grow) return b.w * k / b.grow;
  return k < b.grow + b.hold ? b.w : 0;
}
function platTarget(p, vars) {
  const val = (bind, base) => bind ? bind[1] + bind[2] * vars[bind[0]] : base;
  return { x: val(p.bx, p.x), y: val(p.by, p.y), w: val(p.bw, p.w) };
}

function buildDyn(s, prev) {
  const L = s.L, out = [];
  const add = (id, x, y, w, h) => {
    if (w < 1) return;
    let o = null;
    for (const q of prev) if (q.id === id) { o = q; break; }
    out.push({ id, x, y, w, h, px: o ? o.x : x, py: o ? o.y : y });
  };
  if (!s.fixed) {
    if (L.score) add('score', L.score.x, L.score.y, textWidth(scoreText(s), 2), 14);
    if (L.hearts) L.hearts.at.forEach((h, i) => { if (s.hearts[i] >= 0) add('heart' + i, h[0], h[1], 18, 14); });
    if (L.name_) { const q = namePos(L, s.t); add('name', q.x, q.y, textWidth(L.name_.text, 2), 14); }
    if (L.bar) add('bar', L.bar.x, L.bar.y, barWidth(L, s.t), 12);
    if (s.menu?.open) add('menu', s.menu.x, s.menu.y, MENU_W, MENU_H);
  }
  s.lifts.forEach((y, i) => add('lift' + i, L.lifts[i].x, y, L.lifts[i].w, 8));
  s.plats.forEach((p, i) => add('plat' + i, p.x, p.y, p.w, 8));
  return out;
}

/* ---------- Eingriffe über Maus und Finger ---------- */

export function clampMenu(L, x, y) {
  const a = L.menu.area;
  return [Math.max(a[0], Math.min(a[2] - MENU_W, x)), Math.max(a[1], Math.min(a[3], y))];
}

export function applyUi(s, a) {
  if (s.done || s.dead) return;
  if (a.type === 'menu' && s.menu) { s.menu.open = !s.menu.open; s.ev.push({ k: s.menu.open ? 'open' : 'close' }); }
  else if (a.type === 'drag' && s.menu?.open) { [s.menu.tx, s.menu.ty] = clampMenu(s.L, a.x, a.y); }
  else if (a.type === 'slider' && s.L.slider) { if (!s.fixed) s.slider = Math.max(0, Math.min(1, a.v)); }
  else if (a.type === 'var' && !s.fixed) setVar(s, a.key, a.dir);
}

function setVar(s, key, dir) {
  const L = s.L, v = L.vars.find(q => q.key === key);
  if (!v) return;
  const i = v.vals.indexOf(s.vars[key]);
  let n;
  if (L.exclusive) { // genau ein Problem muss immer aktiv sein
    if (s.vars[key] === 'an') { s.ev.push({ k: 'deny' }); return; }
    for (const q of L.vars) if (q.vals.includes('an')) s.vars[q.key] = 'aus';
    s.vars[key] = 'an';
    s.ev.push({ k: 'var' });
    return;
  }
  n = i + dir;
  if (v.vals.length === 2) n = 1 - i;
  if (n < 0 || n >= v.vals.length) { s.ev.push({ k: 'deny' }); return; }
  if (L.shared) { // ein Wert steigt, der andere sinkt
    const o = L.vars.find(q => q.key === L.shared.find(k => k !== key)), j = o.vals.indexOf(s.vars[o.key]) - dir;
    if (L.shared.includes(key)) {
      if (j < 0 || j >= o.vals.length) { s.ev.push({ k: 'deny' }); return; }
      s.vars[o.key] = o.vals[j];
    }
  }
  s.vars[key] = v.vals[n];
  s.ev.push({ k: 'var' });
}

export function panelButtons(L) {
  if (!L.panel) return [];
  const [px, py] = L.panel, out = [];
  L.vars.forEach((v, i) => {
    const y = py + PANEL_HEAD + i * PANEL_ROW;
    if (v.vals.length === 2) out.push({ key: v.key, dir: 1, x: px + PANEL_W - 48, y, w: 46, h: PANEL_ROW, label: 'swap' });
    else {
      out.push({ key: v.key, dir: -1, x: px + PANEL_W - 48, y, w: 23, h: PANEL_ROW, label: '-' });
      out.push({ key: v.key, dir: 1, x: px + PANEL_W - 24, y, w: 23, h: PANEL_ROW, label: '+' });
    }
  });
  return out;
}

/* ---------- Kollision ---------- */

export function flickerOn(s, ch, t = s.t) {
  if (s.fixed) return false;
  const n = s.L.flick || 80, k = t % (2 * n), ov = 14;
  return ch === 'a' ? k < n + ov : (k >= n || k < ov);
}
export const doorOpen = (s, i) => s.doors[i] > 0 || s.vars.tuer === 'aus';

function solidCell(s, c, r) {
  if (c < 0 || c >= COLS || r < 0) return true;
  if (r >= ROWS) return false;
  switch (s.L.grid[r][c]) {
    case '#': case 'M': return true;
    case '?': return s.fixed;
    case 'a': case 'b': return flickerOn(s, s.L.grid[r][c]);
    case 'D': return !doorOpen(s, 0);
    case 'E': return !doorOpen(s, 1);
    default: return false;
  }
}
const cell = v => Math.floor(v / T);

// Kollidiert die Box an (x,y) mit einem festen Feld, das sie an (ox,oy) noch nicht berührt hat?
// Felder, in denen man schon steckt (z. B. ein Block, der gerade erschienen ist), halten nie fest.
function blocked(s, x, y, ox, oy) {
  const c0 = cell(x + EPS), c1 = cell(x + PW - EPS), r0 = cell(y + EPS), r1 = cell(y + PH - EPS);
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
    if (!solidCell(s, c, r)) continue;
    const inside = ox + PW - EPS > c * T && ox + EPS < c * T + T && oy + PH - EPS > r * T && oy + EPS < r * T + T;
    if (!inside) return true;
  }
  return false;
}

function moveX(s, p, dx) {
  if (!dx) return false;
  const nx = p.x + dx;
  if (!blocked(s, nx, p.y, p.x, p.y)) { p.x = nx; return false; }
  const e = dx > 0 ? cell(nx + PW - EPS) * T - PW : (cell(nx + EPS) + 1) * T;
  if (dx > 0 ? e >= p.x - EPS : e <= p.x + EPS) if (!blocked(s, e, p.y, p.x, p.y)) p.x = e;
  return true;
}

function moveY(s, p, dy, gs) {
  const down = dy * gs > 0; // in Richtung der Schwerkraft
  let ny = p.y + dy, hit = false, ride = null;
  if (blocked(s, p.x, ny, p.x, p.y)) {
    if (!down) { // Kantenhilfe: knapp angestoßene Ecken rutschen vorbei
      for (let k = 1; k <= CORNER; k++) for (const d of [k, -k]) {
        if (!blocked(s, p.x + d, ny, p.x, p.y) && !blocked(s, p.x + d, p.y, p.x, p.y)) { p.x += d; p.y = ny; return null; }
      }
    }
    const e = dy > 0 ? cell(ny + PH - EPS) * T - PH : (cell(ny + EPS) + 1) * T;
    ny = (dy > 0 ? e >= p.y - EPS : e <= p.y + EPS) ? e : p.y;
    hit = true;
  }
  if (down) {
    // Einweg-Plattformen: nur in Fallrichtung fest
    const edge0 = gs > 0 ? p.y + PH : p.y, edge1 = gs > 0 ? ny + PH : ny;
    let best = null;
    const test = (x, y, w, h, py, id) => {
      if (p.x + PW <= x + EPS || p.x >= x + w - EPS) return;
      const now = gs > 0 ? y : y + h, before = gs > 0 ? py : py + h;
      const from = gs > 0 ? Math.max(now, before) : Math.min(now, before);
      if ((from - edge0) * gs < -EPS || (edge1 - now) * gs < -EPS) return;
      if (best === null || (best.v - now) * gs > 0) best = { v: now, id };
    };
    for (const d of s.dyn) test(d.x, d.y, d.w, d.h, d.py, d.id);
    const c0 = cell(p.x + EPS), c1 = cell(p.x + PW - EPS), ra = cell(Math.min(p.y, ny)) - 1, rb = cell(Math.max(p.y, ny) + PH) + 1;
    for (let r = Math.max(0, ra); r <= Math.min(ROWS - 1, rb); r++) for (let c = Math.max(0, c0); c <= Math.min(COLS - 1, c1); c++)
      if (s.L.grid[r][c] === '-') test(c * T, r * T, T, 6, r * T, null);
    if (best) {
      const y = gs > 0 ? best.v - PH : best.v;
      if (!blocked(s, p.x, y, p.x, p.y)) { ny = y; hit = true; ride = best.id; }
    }
  }
  p.y = ny;
  return hit ? { down, ride } : null;
}

/* ---------- Gefahren ---------- */

export const active = (s, key) => !(key in s.vars) || s.vars[key] === 'an';

export function beamRect(s, b) { // Laserstrahl bis zum ersten festen Feld oder Menü
  if (b.on && (s.t + (b.off0 || 0)) % (b.on + b.off) >= b.on) return null;
  if (!active(s, 'laser')) return null;
  let r = cell(b.y), y1 = H;
  const c = cell(b.x);
  while (r < ROWS) { if (solidCell(s, c, r)) { y1 = r * T; break; } r++; }
  if (s.menu?.open && !s.fixed && b.x >= s.menu.x && b.x <= s.menu.x + MENU_W && s.menu.y >= b.y - MENU_H && s.menu.y < y1) y1 = Math.max(b.y, s.menu.y);
  return { x: b.x - 2, y: b.y, w: 4, h: y1 - b.y };
}
export function walkerPos(w, t) {
  const span = w.x2 - w.x1, k = (t * w.v + (w.off || 0)) % (2 * span);
  return { x: w.x1 + (k < span ? k : 2 * span - k), y: w.y, dir: k < span ? 1 : -1 };
}
const over = (p, x, y, w, h, m = 0) => p.x + PW > x - m && p.x < x + w + m && p.y + PH > y - m && p.y < y + h + m;

function deadly(s, p) {
  const L = s.L, m = s.margin;
  if (p.y > H + 6 || p.y < -40) return 'fall';
  if (active(s, 'stacheln')) {
    const c0 = Math.max(0, cell(p.x - m)), c1 = Math.min(COLS - 1, cell(p.x + PW + m));
    const r0 = Math.max(0, cell(p.y - m)), r1 = Math.min(ROWS - 1, cell(p.y + PH + m));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const ch = L.grid[r][c];
      if (ch === '^' && over(p, c * T + 3, r * T + 8, 10, 8, m)) return 'spike';
      if (ch === 'v' && over(p, c * T + 3, r * T, 10, 8, m)) return 'spike';
    }
  }
  for (const b of L.beams || []) { const q = beamRect(s, b); if (q && q.h > 0 && over(p, q.x, q.y, q.w, q.h, m)) return 'beam'; }
  for (const w of L.walkers || []) { const q = walkerPos(w, s.t); if (over(p, q.x + 2, q.y + 3, 12, 11, m)) return 'walker'; }
  for (const q of s.patches) if (q.wait <= 0 && over(p, q.x - 6, q.y - 5, 12, 10, m)) return 'patch';
  return null;
}

/* ---------- Ein Schritt ---------- */
// inp: { l, r, j, jp }  links, rechts, Sprung gehalten, Sprung neu gedrückt

export function step(s, inp) {
  if (s.done || s.dead) return;
  const L = s.L;
  s.t++;

  // Menü, Aufzug und Code-Plattformen folgen ihren Zielen mit begrenztem Tempo
  if (s.menu) {
    const dx = s.menu.tx - s.menu.x, dy = s.menu.ty - s.menu.y, d = Math.hypot(dx, dy), v = 3;
    if (d <= v) { s.menu.x = s.menu.tx; s.menu.y = s.menu.ty; } else { s.menu.x += dx / d * v; s.menu.y += dy / d * v; }
  }
  for (let i = 0; i < s.lifts.length; i++) {
    const l = L.lifts[i], ty = l.y0 + (l.y1 - l.y0) * s.slider;
    s.lifts[i] += Math.max(-1.5, Math.min(1.5, ty - s.lifts[i]));
  }
  for (let i = 0; i < s.plats.length; i++) {
    const q = platTarget(L.plats[i], s.vars), p = s.plats[i];
    for (const k of ['x', 'y', 'w']) p[k] += Math.max(-1.6, Math.min(1.6, q[k] - p[k]));
  }
  for (let i = 0; i < s.hearts.length; i++) {
    if (s.hearts[i] < 0) { s.hearts[i]++; if (s.hearts[i] === 0) s.ev.push({ k: 'heartback', i }); }
    else if (s.hearts[i] > 0 && ++s.hearts[i] > HEART_HOLD) { s.hearts[i] = -HEART_GONE; s.ev.push({ k: 'heart', i }); }
  }
  const prev = s.dyn;
  s.dyn = buildDyn(s, prev);

  if (L.gravTimer && !s.fixed && s.t % L.gravTimer === 0) { for (const p of s.p) p.g *= -1; s.ev.push({ k: 'flip' }); }

  // Schalter und Türen
  for (let i = 0; i < 2; i++) if (s.doors[i] > 0) s.doors[i]--;
  for (const q of L.plates) for (const p of s.p) if (over(p, q.x, q.y, q.w, q.h)) {
    if (!s.doors[q.door]) s.ev.push({ k: 'door' });
    s.doors[q.door] = 18;
  }

  // Pflaster des Entwicklers
  if (L.patch) {
    if (s.t % L.patch.every === 0) {
      const p = s.p[0];
      s.patches.push({ x: Math.max(12, Math.min(W - 12, p.x + PW / 2)), y: 6, wait: 45 });
      s.ev.push({ k: 'throw' });
    }
    for (const q of s.patches) {
      if (q.wait > 0) { q.wait--; continue; }
      q.y += L.patch.v || 2.2;
      const m = s.menu;
      if (q.y > H || solidCell(s, cell(q.x), cell(q.y + 5)) || (m?.open && q.x > m.x && q.x < m.x + MENU_W && q.y + 5 > m.y && q.y - 5 < m.y + 12)) { q.gone = true; s.ev.push({ k: 'splat', x: q.x, y: q.y }); }
    }
    if (s.patches.some(q => q.gone)) s.patches = s.patches.filter(q => !q.gone);
  }

  for (const p of s.p) stepPlayer(s, p, inp);

  // Doppelgänger
  if (L.clone && !s.cloned && !s.fixed) {
    const c = L.clone, p = s.p[0];
    if (over(p, c.x, c.y, c.w, c.h)) {
      s.cloned = true;
      s.p.push(newPlayer(c.to[0], c.to[1], c.g || 1, !!c.mirror));
      s.ev.push({ k: 'clone', x: c.to[0], y: c.to[1] });
    }
  }

  for (const p of s.p) {
    L.coins.forEach((c, i) => {
      if (!(s.coins >> i & 1) && over(p, c.x, c.y, c.w, c.h)) { s.coins |= 1 << i; s.ev.push({ k: 'coin', x: c.x + 5, y: c.y + 5 }); }
    });
    if (L.beetle && !s.beetle && over(p, L.beetle.x, L.beetle.y, L.beetle.w, L.beetle.h)) { s.beetle = true; s.ev.push({ k: 'beetle', x: L.beetle.x + 6, y: L.beetle.y + 6 }); }
    const why = deadly(s, p);
    if (why) { s.dead = true; s.ev.push({ k: 'die', why, x: p.x + PW / 2, y: Math.min(H - 4, p.y + PH / 2) }); return; }
  }
  for (const p of s.p) if (over(p, L.goal.x, L.goal.y, L.goal.w, L.goal.h)) { s.done = true; s.ev.push({ k: 'win', x: p.x, y: p.y }); return; }
}

export function gravity(s, p) {
  const v = s.vars.schwerkraft ?? 1;
  return p.g * v;
}

function stepPlayer(s, p, inp) {
  const g = gravity(s, p), gs = Math.sign(g), gm = Math.abs(g);
  const run = 0.5 + 0.47 * (s.vars.tempo ?? 3);
  const jv = Math.sqrt(2 * G * ((s.vars.sprung ?? 3) * T + 5)) + G / 2;

  // Mitfahren auf Plattformen
  if (p.ride) {
    const d = s.dyn.find(q => q.id === p.ride);
    if (d) {
      moveX(s, p, d.x - d.px);
      const ty = gs > 0 ? d.y - PH : d.y + d.h;
      if (ty !== p.y && Math.abs(ty - p.y) < 12 && !blocked(s, p.x, ty, p.x, p.y)) p.y = ty;
      if (d.id.startsWith('heart') && s.L.hearts.crumble) { const i = +d.id.slice(5); if (s.hearts[i] === 0) s.hearts[i] = 1; }
    }
  }

  let dir = (inp.r ? 1 : 0) - (inp.l ? 1 : 0);
  if (p.mirror) dir = -dir;
  if (p.lock > 0) p.lock--;
  else {
    const want = dir * run, a = dir ? (p.ground ? 0.34 : 0.24) : (p.ground ? 0.38 : 0.14);
    p.vx += Math.max(-a, Math.min(a, want - p.vx));
    if (dir) p.face = dir;
  }

  // Magnetwände
  p.wall = 0;
  if (!p.ground && !s.fixed) {
    const mid = cell(p.y + PH / 2);
    if (mid >= 0 && mid < ROWS) for (const side of [-1, 1]) {
      const edge = side > 0 ? p.x + PW : p.x;
      for (let k = 0; k < 3; k++) {
        const c = side > 0 ? cell(edge - EPS * 2) + 1 + k : cell(edge + EPS * 2) - 1 - k;
        if (c < 0 || c >= COLS || !solidCell(s, c, mid)) continue;
        if (s.L.grid[mid][c] === 'M') {
          const dist = side > 0 ? c * T - edge : edge - (c + 1) * T;
          if (dist < 0.6) p.wall = side;
          else if (dist < 40) p.vx += side * 0.13;
        }
        break;
      }
    }
  }

  // Sprung mit Kantenzeit und Vormerkung
  p.buf = inp.jp ? BUFFER : Math.max(0, p.buf - 1);
  p.coy = p.ground ? COYOTE : Math.max(0, p.coy - 1);
  if (p.buf && p.coy) {
    p.vy = -gs * jv; p.buf = p.coy = 0; p.jumping = true; p.ride = null;
    s.ev.push({ k: 'jump', x: p.x + PW / 2, y: gs > 0 ? p.y + PH : p.y });
  } else if (p.buf && p.wall) {
    p.vy = -gs * jv * 0.95; p.vx = -p.wall * 1.7; p.lock = 8; p.buf = 0; p.jumping = true; p.face = -p.wall; p.wall = 0;
    s.ev.push({ k: 'jump', x: p.x + PW / 2, y: p.y + PH / 2 });
  }
  if (p.jumping && !inp.j) { if (p.vy * gs < -1.6) p.vy = -gs * Math.max(1.6, Math.abs(p.vy) * 0.5); p.jumping = false; }

  p.vy += g * G;
  if (p.vy * gs > MAXFALL) p.vy = MAXFALL * gs;
  if (p.wall && p.vy * gs > 0.55) p.vy = 0.55 * gs;

  if (moveX(s, p, p.vx)) p.vx = 0;
  const was = p.ground, vy = p.vy;
  p.ground = false; p.ride = null;
  const hit = moveY(s, p, p.vy, gs);
  if (hit) {
    p.vy = 0; p.jumping = false;
    if (hit.down) {
      p.ground = true; p.ride = hit.ride;
      if (!was && Math.abs(vy) > 1.5) s.ev.push({ k: 'land', x: p.x + PW / 2, y: gs > 0 ? p.y + PH : p.y });
    }
  }

  // Kipplinien der Schwerkraft
  if (s.L.flips && !s.fixed) s.L.flips.forEach((f, i) => {
    const inside = over(p, f[0], f[1], f[2], f[3]), bit = 1 << i;
    if (inside && !(p.flips & bit)) { p.flips |= bit; p.g *= -1; p.vy *= 0.4; p.ground = false; p.coy = 0; p.ride = null; s.ev.push({ k: 'flip' }); }
    else if (!inside) p.flips &= ~bit;
  });
}
