// Zeichnet das Spiel in 480x300 echten Pixeln: 28 Pixel Nachrichtenleiste, darunter 480x272 Spielfeld.
import { T, COLS, ROWS, W, H, PW, PH, MENU_W, MENU_H, SLIDER_W, SLIDER_H, PANEL_W, PANEL_ROW, PANEL_HEAD, flickerOn, doorOpen, active, beamRect, walkerPos, scoreText, panelButtons, gravity } from './sim.js';
import { drawText, textWidth, wrap } from './font.js';

export const BAR = 28, VW = W, VH = H + BAR;
const INK = '#14161f', CREAM = '#fff3d9', CORAL = '#ff5d52', CYAN = '#35d6d0', GOLD = '#ffc53d', MISS = '#ff2bd6';

export const PAL = [
  { sky: ['#7fd4d6', '#9fdfd8', '#c5e9d3', '#eaf0cf', '#fbeac2'], tile: '#2b3f63', tile2: '#22334f', top: '#38b48b', top2: '#7fe0a8', text: '#1c2947', glow: '#ffffff', a: '#ff8a5c', b: '#5b7fff' },
  { sky: ['#1f6f8b', '#23788f', '#288293', '#2f8c97', '#38979b'], tile: '#dfe3dc', tile2: '#b9c0bb', top: '#16375c', top2: '#3f74b8', text: '#fdfdf5', glow: '#123', a: '#ffb454', b: '#d8f1ff' },
  { sky: ['#e2583e', '#ec7446', '#f39253', '#f8b066', '#fbcd84'], tile: '#54324a', tile2: '#43263c', top: '#ffd97a', top2: '#fff0b8', text: '#2c1628', glow: '#fff', a: '#1fb7a6', b: '#6a4bd8' },
  { sky: ['#17153a', '#1d1a48', '#241f56', '#2c2565', '#362c75'], tile: '#5a5597', tile2: '#47427d', top: '#c6f24e', top2: '#ecffa6', text: '#ecffa6', glow: '#17153a', a: '#ff7ac8', b: '#57c7ff' },
  { sky: ['#15181e', '#15181e', '#171a21', '#171a21', '#191d25'], tile: '#262c38', tile2: '#1f242e', top: '#5fd38d', top2: '#a8f0c4', text: '#e8ecf2', glow: '#15181e', a: '#ff8f6b', b: '#6fb1ff' },
];

/* ---------- Figuren ---------- */

const BODY = [
  '...oooooo...', '..owwwwwwo..', '.owwwwwwwwo.', '.owwwokwokw.', '.owwwokwokwo', '.owwwwwwwwo.', '..orrrrrro..', '.orrrrrrrro.', '..owwwwwwo..', '..owwwwwso..', '..owwwwsso..',
];
const LEGS = {
  idle: ['...oooooo...', '...ow..wo...', '...oo..oo...'],
  run0: ['...oooooo...', '..oo...owo..', '..o.....oo..'],
  run1: ['...oooooo...', '....owwo....', '....oooo....'],
  run2: ['...oooooo...', '..owo...oo..', '..oo.....o..'],
  air: ['...oooooo...', '..owo.owo...', '..oo..oo....'],
};
const spriteCache = {};
function sprite(legs, tint, gold) {
  const id = legs + (tint || '') + (gold ? 'g' : '');
  if (spriteCache[id]) return spriteCache[id];
  const c = document.createElement('canvas'); c.width = 12; c.height = 14;
  const g = c.getContext('2d'), col = { o: INK, w: CREAM, k: '#2456c9', r: gold ? GOLD : CORAL, s: '#e3cfa8' };
  [...BODY, ...LEGS[legs]].forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.') { g.fillStyle = tint || col[ch]; g.fillRect(x, y, 1, 1); } }));
  return (spriteCache[id] = c);
}

export function drawPlayer(g, p, t, o = {}) {
  let legs = 'idle';
  if (!p.ground) legs = 'air'; else if (Math.abs(p.vx) > 0.35) legs = ['run0', 'run1', 'run2', 'run1'][Math.floor(t / 5) % 4];
  const bob = p.ground && legs === 'idle' && t % 80 > 40 ? 1 : 0, x = Math.round(p.x) - 1, y = Math.round(p.y);
  const put = (img, dx, a) => {
    g.save(); g.globalAlpha = a; g.translate(x + 6 + dx, y + 7); g.scale(p.face < 0 ? -1 : 1, o.up ? -1 : 1);
    g.drawImage(img, -6, -7 + (bob && legs === 'idle' ? 0 : 0)); g.restore();
  };
  if (o.split) { put(sprite(legs, CYAN), -o.split, 0.65); put(sprite(legs, CORAL), o.split, 0.65); }
  put(sprite(legs, null, o.gold), 0, o.alpha ?? 1);
}

export function drawDev(g, x, y, mood = 'sorry', t = 0, k = 1) {
  const R = (a, b, w, h, c) => { g.fillStyle = c; g.fillRect(x + a * k, y + b * k, w * k, h * k); };
  const blink = t % 210 < 7;
  R(4, 19, 16, 5, '#3f6fb5'); R(2, 21, 20, 3, '#3f6fb5'); R(10, 19, 4, 3, '#e9a77a'); R(9, 21, 1, 3, CREAM); R(14, 21, 1, 3, CREAM); // Kapuzenpulli
  R(5, 5, 14, 13, '#f2b98b'); R(7, 18, 10, 2, '#f2b98b'); R(17, 6, 2, 12, '#dd9d70'); // Gesicht
  R(4, 1, 15, 5, '#4a2f27'); R(3, 3, 3, 8, '#4a2f27'); R(18, 3, 2, 6, '#4a2f27'); R(7, 0, 3, 1, '#4a2f27'); R(13, 0, 4, 1, '#4a2f27'); R(9, 5, 3, 1, '#4a2f27'); R(15, 5, 2, 1, '#4a2f27'); // Haare
  R(5, 15, 2, 3, '#7a4f3c'); R(7, 17, 10, 2, '#7a4f3c'); R(16, 15, 2, 3, '#7a4f3c'); // Bart
  R(6, 9, 5, 4, INK); R(13, 9, 5, 4, INK); R(11, 10, 2, 1, INK); // Brille
  R(7, 10, 3, 2, '#e8fbff'); R(14, 10, 3, 2, '#e8fbff');
  if (!blink) { const d = mood === 'panic' ? 0 : 1; R(8 + (d && t % 400 > 200 ? 1 : 0), 10, 1, 2, INK); R(15 + (d && t % 400 > 200 ? 1 : 0), 10, 1, 2, INK); } else { R(7, 10, 3, 1, '#f2b98b'); R(14, 10, 3, 1, '#f2b98b'); }
  if (mood === 'angry') { R(6, 7, 3, 1, INK); R(9, 8, 2, 1, INK); R(15, 7, 3, 1, INK); R(13, 8, 2, 1, INK); R(9, 15, 6, 1, '#7d2e2e'); }
  else if (mood === 'panic') { R(6, 7, 4, 1, INK); R(14, 7, 4, 1, INK); R(10, 14, 4, 3, '#7d2e2e'); R(19, 7, 2, 3, '#8fd8ff'); }
  else if (mood === 'happy') { R(8, 14, 8, 1, '#7d2e2e'); R(9, 15, 6, 1, CREAM); }
  else { R(6, 8, 2, 1, INK); R(8, 7, 3, 1, INK); R(16, 8, 2, 1, INK); R(13, 7, 3, 1, INK); R(9, 15, 6, 1, '#7d2e2e'); R(9, 16, 1, 1, '#7d2e2e'); R(14, 16, 1, 1, '#7d2e2e'); }
  R(1, 8, 3, 6, CORAL); R(20, 8, 3, 6, CORAL); // Kopfhörer
}

export function drawBeetle(g, x, y, t, k = 1, ghost = false) {
  const R = (a, b, w, h, c) => { g.fillStyle = c; g.fillRect(x + a * k, y + b * k, w * k, h * k); };
  const m = ghost ? '#6b7080' : GOLD, d = ghost ? '#4a4f5e' : '#c9821a', l = ghost ? '#868b9b' : '#fff0a8', leg = t % 20 < 10 ? 0 : 1;
  R(2, 3, 8, 7, m); R(3, 2, 6, 9, m); R(4, 0, 4, 3, INK); R(3, 0, 1, 1, INK); R(8, 0, 1, 1, INK);
  R(5, 3, 2, 8, d); R(3, 4, 1, 2, l); R(8, 7, 1, 2, d); R(3, 8, 1, 1, d);
  R(1, 4 + leg, 1, 1, INK); R(0, 7, 2, 1, INK); R(1, 10 - leg, 1, 1, INK); R(10, 4 + leg, 1, 1, INK); R(10, 7, 2, 1, INK); R(10, 10 - leg, 1, 1, INK);
}

/* ---------- Hintergründe und feste Felder ---------- */

function rng(seed) { let a = seed * 7919 + 13; return () => ((a = (a * 16807) % 2147483647) / 2147483647); }
function disc(g, cx, cy, r, c) { g.fillStyle = c; for (let y = -r; y <= r; y++) { const w = Math.round(Math.sqrt(r * r - y * y)); g.fillRect(cx - w, cy + y, 2 * w, 1); } }

export function drawBackground(g, w, seed) {
  const P = PAL[w], r = rng(seed + 1), bands = P.sky.length;
  for (let i = 0; i < bands; i++) {
    const y = Math.floor(i * H / bands), h = Math.ceil(H / bands);
    g.fillStyle = P.sky[i]; g.fillRect(0, y, W, h);
    if (i) for (let x = 0; x < W; x += 4) { g.fillRect(x, y - 2, 2, 2); g.fillRect(x + 2, y - 5, 1, 1); }
  }
  if (w === 0) {
    disc(g, 392, 74, 34, '#fff6d6'); disc(g, 392, 74, 28, '#ffe9a3');
    g.fillStyle = P.sky[1]; g.fillRect(356, 70, 72, 3); g.fillStyle = '#ffe9a3'; g.fillRect(372, 70, 60, 3); // verrutschte Bildzeile
    for (let i = 0; i < 5; i++) { const x = r() * W, y = 20 + r() * 90, s = 26 + r() * 30; g.fillStyle = '#ffffffb0'; g.fillRect(x | 0, y | 0, s | 0, 6); g.fillRect((x + 6) | 0, (y - 5) | 0, (s * 0.55) | 0, 5); g.fillRect((x - 8) | 0, (y + 4) | 0, (s * 0.8) | 0, 4); }
    const hill = (base, amp, f, c, ph) => { g.fillStyle = c; for (let x = 0; x < W; x += 2) { const y = base - Math.round((Math.sin(x * f + ph) + Math.sin(x * f * 2.3 + ph * 2) * 0.4) * amp); g.fillRect(x, y, 2, H - y); } };
    hill(176, 20, 0.013, '#9fd6bd', seed); hill(206, 14, 0.021, '#74bfa6', seed * 2 + 1);
    for (let i = 0; i < 14; i++) { const x = (r() * W) | 0, y = 196 + ((r() * 18) | 0); g.fillStyle = '#4d9c8b'; g.fillRect(x, y, 9, 12); g.fillRect(x + 2, y - 4, 5, 4); g.fillRect(x + 4, y + 12, 2, 6); }
  } else if (w === 1) {
    g.fillStyle = '#ffffff10'; for (let y = 0; y < H; y += 12) for (let x = (y / 12 % 2) * 12; x < W; x += 24) g.fillRect(x, y, 6, 6);
    for (let i = 0; i < 6; i++) {
      const x = (r() * 400) | 0, y = (10 + r() * 170) | 0, ww = (70 + r() * 90) | 0, hh = (40 + r() * 50) | 0;
      g.fillStyle = '#1a5a72'; g.fillRect(x + 3, y + 3, ww, hh); g.fillStyle = '#3e9ba3'; g.fillRect(x, y, ww, hh); g.fillStyle = '#2a7f8f'; g.fillRect(x, y, ww, 8); g.fillStyle = '#58b1b3';
      for (let k = 0; k < hh / 10 - 2; k++) g.fillRect(x + 6, y + 15 + k * 8, ((0.3 + r() * 0.55) * ww) | 0, 3);
      g.fillRect(x + ww - 7, y + 2, 4, 4);
    }
  } else if (w === 2) {
    disc(g, 120, 118, 46, '#ffe7a6'); g.fillStyle = P.sky[2]; for (let i = 0; i < 6; i++) g.fillRect(70, 122 + i * 8, 100, 1 + i);
    const ridge = (base, step, c, lo) => { g.fillStyle = c; let y = base; for (let x = 0; x < W; x += step) { y += (r() - 0.5) * step * 1.3; y = Math.max(base - lo, Math.min(base + lo, y)); g.fillRect(x, y | 0, step, H); } };
    ridge(170, 6, '#c2553f', 34); ridge(208, 14, '#8f3d46', 22);
    for (let i = 0; i < 5; i++) { // Löcher im Bild: Karomuster für „durchsichtig“
      const x = (r() * 26 | 0) * 16, y = (1 + r() * 9 | 0) * 16, n = 2 + (r() * 3 | 0);
      for (let a = 0; a < n * 4; a++) for (let b = 0; b < 6; b++) { g.fillStyle = (a + b) % 2 ? '#ffffff66' : '#d9d0cc66'; g.fillRect(x + a * 4, y + b * 4, 4, 4); }
    }
    g.fillStyle = '#ffffff30'; for (let i = 0; i < 9; i++) { const y = 200 + i * i; g.fillRect(300, y, 180, 1); } for (let i = 0; i < 10; i++) for (let k = 0; k < 72; k += 2) g.fillRect(390 + ((i - 5) * (6 + k * 0.4) | 0), 200 + k, 1, 1);
  } else if (w === 3) {
    for (let i = 0; i < 90; i++) { g.fillStyle = r() < 0.2 ? '#c6f24e99' : '#ffffff55'; g.fillRect((r() * W) | 0, (r() * H) | 0, 1, 1); }
    disc(g, 90, 190, 58, '#3d3488'); disc(g, 78, 178, 46, '#4a3fa0'); disc(g, 380, 70, 20, '#e07ac4'); disc(g, 374, 64, 14, '#ef9bd3');
    g.fillStyle = '#e8c9ff'; for (let x = -36; x < 36; x++) g.fillRect(380 + x, 70 + Math.round(x * 0.28), 1, Math.abs(x) < 19 ? (x % 2 ? 0 : 1) : 2);
    g.fillStyle = '#ffffff12'; for (let i = 0; i < 9; i++) for (let x = 0; x < W; x += 2) { const d = Math.hypot(x - 240, i * 34 - 120); g.fillRect(x, i * 34 + Math.round(900 / (d + 30)), 1, 1); }
  } else {
    const cols = ['#ff8f6b55', '#6fb1ff55', '#5fd38d55', '#e8ecf233', '#d49bff55'];
    g.fillStyle = '#1c2029'; g.fillRect(0, 0, 22, H); g.fillStyle = '#ffffff0a'; for (let i = 0; i < 6; i++) g.fillRect(30 + i * 16, 0, 1, H);
    for (let y = 6, n = 1; y < H; y += 12, n++) {
      drawText(g, String(n), 18 - textWidth(String(n)), y, '#3a4150');
      let x = 30 + ((r() * 5) | 0) * 16; const k = r() < 0.18 ? 0 : 1 + ((r() * 5) | 0);
      for (let i = 0; i < k; i++) { const ww = 8 + ((r() * 46) | 0); g.fillStyle = cols[(r() * 5) | 0]; g.fillRect(x, y + 1, ww, 4); x += ww + 5; }
    }
  }
}

function tileArt(g, P, w, x, y, n, r) { // n: Nachbarn oben, unten, links, rechts fest?
  g.fillStyle = P.tile; g.fillRect(x, y, T, T);
  if (w === 0) { g.fillStyle = P.tile2; for (let i = 0; i < 4; i++) g.fillRect(x + (r() * 14 | 0), y + 4 + (r() * 10 | 0), 2 + (r() * 3 | 0), 2); g.fillStyle = '#3d5583'; g.fillRect(x + (r() * 14 | 0), y + 6 + (r() * 8 | 0), 2, 1); }
  else if (w === 1) { g.fillStyle = '#eef1ea'; if (!n[2]) g.fillRect(x, y, 2, T); g.fillStyle = P.tile2; if (!n[3]) g.fillRect(x + T - 2, y, 2, T); if (!n[1]) g.fillRect(x, y + T - 2, T, 2); if (r() < 0.35) { g.fillStyle = '#c9cfc9'; g.fillRect(x + 4, y + 7, 9, 2); g.fillRect(x + 4, y + 11, 6, 2); } }
  else if (w === 2) { g.fillStyle = P.tile2; g.fillRect(x, y + 7, T, 1); g.fillRect(x, y + 15, T, 1); g.fillRect(x + 4, y, 1, 7); g.fillRect(x + 12, y + 8, 1, 7); g.fillStyle = '#6a4260'; g.fillRect(x + 5, y + 1, 6, 1); if (r() < 0.08) { g.fillStyle = P.sky[2]; g.fillRect(x + 6, y + 9, 5, 5); } }
  else if (w === 3) { g.fillStyle = P.tile2; g.fillRect(x, y + T - 1, T, 1); g.fillRect(x + T - 1, y, 1, T); g.fillStyle = '#6e69ad'; g.fillRect(x + 2, y + 2, 2, 2); if (r() < 0.2) { g.fillStyle = P.tile2; g.fillRect(x + 4, y + 6, 8, 5); g.fillStyle = '#c6f24e88'; g.fillRect(x + 5, y + 7, 2, 1); } }
  else { const cs = ['#ff8f6b', '#6fb1ff', '#5fd38d', '#d49bff', '#8b93a5']; let a = x + 2; for (let k = 0; k < 2; k++) { a = x + 2 + (r() * 5 | 0); g.globalAlpha = 0.55; g.fillStyle = cs[r() * 5 | 0]; g.fillRect(a, y + 5 + k * 5, 3 + (r() * 8 | 0) % (T - (a - x) - 2), 2); g.globalAlpha = 1; } }
  if (!n[0]) {
    g.fillStyle = P.top; g.fillRect(x, y, T, 4); g.fillStyle = P.top2; g.fillRect(x, y, T, 1);
    if (w === 0) { g.fillStyle = P.top; for (let i = 0; i < T; i += 4) g.fillRect(x + i, y + 4, 2, 1 + (r() * 3 | 0)); }
    if (w === 1) { g.fillStyle = P.top; g.fillRect(x, y, T, 5); g.fillStyle = P.top2; g.fillRect(x, y, T, 1); if (!n[3]) { g.fillStyle = CORAL; g.fillRect(x + T - 5, y + 1, 3, 3); } }
  } else if (w !== 1) { g.fillStyle = P.tile2; if (!n[1]) g.fillRect(x, y + T - 2, T, 2); }
  if (w !== 1) { g.fillStyle = '#0000001c'; if (!n[3]) g.fillRect(x + T - 2, y, 2, T); g.fillStyle = '#ffffff18'; if (!n[2]) g.fillRect(x, y, 1, T); }
}

export function buildStatic(L, w, seed) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), P = PAL[w], r = rng(seed + 77);
  drawBackground(g, w, seed);
  const at = (a, b) => a < 0 || a >= COLS || b >= ROWS ? '#' : b < 0 ? '#' : L.grid[b][a];
  // Gruben werden nach unten dunkler
  for (let b = 14; b < ROWS; b++) for (let a = 0; a < COLS; a++) if (at(a, b) !== '#') for (let k = 0; k < 4; k++) { g.fillStyle = `rgba(10,12,26,${0.14 + ((b - 14) * 4 + k) * 0.05})`; g.fillRect(a * T, b * T + k * 4, T, 4); }
  // Schlagschatten der Blöcke
  g.fillStyle = w === 4 ? '#00000055' : '#0a0c1a2b';
  for (let b = 0; b < ROWS; b++) for (let a = 0; a < COLS; a++) if (at(a, b) === '#' || at(a, b) === 'M') g.fillRect(a * T + 3, b * T + 3, T, T);
  for (let b = 0; b < ROWS; b++) for (let a = 0; a < COLS; a++) {
    const ch = at(a, b), x = a * T, y = b * T, s = q => q === '#' || q === 'M';
    if (ch === '#') tileArt(g, P, w, x, y, [s(at(a, b - 1)), s(at(a, b + 1)), s(at(a - 1, b)), s(at(a + 1, b))], r);
    else if (ch === '-') { g.fillStyle = INK; g.fillRect(x, y, T, 6); g.fillStyle = P.top; g.fillRect(x, y, T, 4); g.fillStyle = P.top2; g.fillRect(x, y, T, 1); g.fillStyle = P.tile; g.fillRect(x + 7, y + 4, 2, 2); }
    else if (ch === 'M') {
      g.fillStyle = '#d63d5e'; g.fillRect(x, y, T, T); g.fillStyle = '#f2688a'; g.fillRect(x, y, 2, T); g.fillStyle = '#9c2546'; g.fillRect(x + T - 2, y, 2, T);
      g.fillStyle = CREAM; g.fillRect(x + 5, y + 4, 2, 8); g.fillRect(x + 9, y + 4, 2, 8); g.fillRect(x + 6, y + 3, 4, 2); g.fillStyle = INK; g.fillRect(x + 5, y + 10, 2, 2); g.fillRect(x + 9, y + 10, 2, 2);
    }
  }
  return c;
}

/* ---------- Bewegliches ---------- */

function outlined(g, str, x, y, c, o, k) {
  for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1], [2, 2]]) drawText(g, str, x + a, y + b, o, k);
  drawText(g, str, x, y, c, k);
}
function heart(g, x, y, c, c2) {
  g.fillStyle = INK; g.fillRect(x, y, 18, 8); g.fillRect(x + 2, y + 8, 14, 3); g.fillRect(x + 5, y + 11, 8, 3); g.fillRect(x + 7, y + 13, 4, 2);
  g.fillStyle = c; g.fillRect(x + 1, y + 1, 16, 6); g.fillRect(x + 3, y + 7, 12, 3); g.fillRect(x + 6, y + 10, 6, 2); g.fillRect(x + 8, y + 12, 2, 1);
  g.fillStyle = c2; g.fillRect(x + 1, y + 1, 7, 1); g.fillRect(x + 10, y + 1, 7, 1); g.fillRect(x + 3, y + 3, 3, 2);
  g.fillStyle = INK; g.fillRect(x + 8, y, 2, 4); g.fillRect(x + 7, y, 4, 2);
}
export function box(g, x, y, w, h, fill, edge = INK) { g.fillStyle = edge; g.fillRect(x, y, w, h); g.fillStyle = fill; g.fillRect(x + 1, y + 1, w - 2, h - 2); }
function grip(g, x, y, c) { g.fillStyle = c; for (let a = 0; a < 3; a++) for (let b = 0; b < 2; b++) g.fillRect(x + a * 3, y + b * 3, 2, 2); }

function spikes(g, x, y, up, on, w) {
  for (let i = 0; i < 2; i++) {
    const bx = x + i * 8;
    for (let k = 0; k < 8; k++) {
      const n = k >> 1, yy = up ? y + 8 + k : y + 7 - k;
      if (!on) { if (k % 2) { g.fillStyle = '#ffffff40'; g.fillRect(bx + 3 - n, yy, 1, 1); g.fillRect(bx + 4 + n, yy, 1, 1); } continue; }
      g.fillStyle = INK; g.fillRect(bx + 3 - n, yy, 2 + 2 * n, 1); g.fillStyle = w === 0 ? '#ff5d52' : w === 2 ? '#fff0b8' : '#ff6b6b'; if (n) g.fillRect(bx + 4 - n, yy, 2 * n, 1); g.fillStyle = '#ffffffaa'; if (n) g.fillRect(bx + 4 - n, yy, 1, 1);
    }
  }
}

export function drawWorld(g, s, v) {
  const L = s.L, w = v.world, P = PAL[w], t = v.t, calm = v.calm;
  g.drawImage(v.static, 0, 0);
  const missing = [], spOn = active(s, 'stacheln');

  // Käfer: nur ein Glitzern, bis man nah genug ist
  const beetle = () => {
    if (!L.beetle || s.beetle) return;
    const b = L.beetle, near = s.p.some(p => Math.hypot(p.x + 5 - b.x - 6, p.y + 7 - b.y - 6) < 58), k = t % 150;
    if (near) drawBeetle(g, b.x, b.y + (t % 60 < 30 ? 0 : 1), t);
    else if (k < 24) { const q = k < 8 || k > 16 ? 1 : 2; g.fillStyle = GOLD; g.fillRect(b.x + 6 - q, b.y + 6, q * 2 + 1, 1); g.fillRect(b.x + 6, b.y + 6 - q, 1, q * 2 + 1); }
  };

  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const ch = L.grid[r][c], x = c * T, y = r * T;
    if (ch === '^' || ch === 'v') spikes(g, x, y, ch === '^', spOn, w);
    else if (ch === '?') missing.push([x, y]);
    else if (ch === 'a' || ch === 'b') {
      const on = flickerOn(s, ch), soon = flickerOn(s, ch, s.t + 22) !== on, col = P[ch];
      if (on) {
        g.globalAlpha = soon ? 0.72 : 1; g.fillStyle = INK; g.fillRect(x, y, T, T); g.fillStyle = col; g.fillRect(x + 1, y + 1, T - 2, T - 2);
        g.fillStyle = '#ffffff66'; g.fillRect(x + 1, y + 1, T - 2, 2); g.fillStyle = '#00000022'; g.fillRect(x + 1, y + T - 4, T - 2, 3);
        g.fillStyle = INK; if (ch === 'a') { g.fillRect(x + 6, y + 6, 4, 4); } else { g.fillRect(x + 4, y + 7, 8, 2); } g.globalAlpha = 1;
      } else {
        g.fillStyle = col; g.globalAlpha = soon ? 1 : 0.7;
        for (let i = 0; i < T; i += 4) { g.fillRect(x + i, y, 2, 1); g.fillRect(x + i + 1, y + T - 1, 2, 1); g.fillRect(x, y + i, 1, 2); g.fillRect(x + T - 1, y + i + 1, 1, 2); }
        if (soon) { g.globalAlpha = 0.3; g.fillRect(x + 1, y + 1, T - 2, T - 2); } g.globalAlpha = 1;
      }
    } else if (ch === 'D' || ch === 'E') {
      if (doorOpen(s, ch === 'D' ? 0 : 1)) { g.fillStyle = '#ffffff50'; for (let i = 2; i < T; i += 6) { g.fillRect(x + 4, y + i, 1, 2); g.fillRect(x + 11, y + i, 1, 2); } }
      else { g.fillStyle = INK; g.fillRect(x + 1, y, 14, T); g.fillStyle = '#ffb02e'; g.fillRect(x + 2, y, 12, T); g.fillStyle = INK; for (let i = 0; i < T; i++) g.fillRect(x + 2 + ((i + 6) % 12), y + i, Math.min(5, 12 - ((i + 6) % 12)), 1); g.fillStyle = '#fff3c4'; g.fillRect(x + 2, y, 1, T); }
    }
  }
  for (const q of L.plates) { const down = s.doors[q.door] > 14, d = down ? 3 : 0; g.fillStyle = INK; g.fillRect(q.x - 1, q.up ? 32 : q.y + 3, 16, 3); g.fillStyle = down ? '#7fe0a8' : '#ffb02e'; if (q.up) g.fillRect(q.x + 1, q.y, 12, 6 - d); else g.fillRect(q.x + 1, q.y + d, 12, 6 - d); }

  // Kipplinien
  (L.flips || []).forEach(f => {
    g.fillStyle = '#c6f24e33'; g.fillRect(f[0] - 2, f[1], f[2] + 4, f[3]); g.fillStyle = '#c6f24e'; g.fillRect(f[0] + 2, f[1], 2, f[3]);
    for (let i = 0; i < f[3]; i += 24) { const o = calm ? i : (i + t * 0.5) % f[3], up = (i / 24) % 2; g.fillStyle = '#ecffa6'; const y = f[1] + (up ? f[3] - o : o) | 0; for (let k = 0; k < 4; k++) if (y + k < f[1] + f[3] && y + k > f[1]) g.fillRect(f[0] + 3 - (up ? k : 3 - k), y + k, 1 + 2 * (up ? k : 3 - k) - 1 || 1, 1); }
  });

  // Ziel
  if (!L.dev) {
    const q = L.goal, x = q.x - 2, y = q.y - 2, k = calm ? 0 : Math.sin(t / 14);
    g.fillStyle = INK; g.fillRect(x, y, 16, 24); g.fillStyle = CREAM; g.fillRect(x + 1, y + 1, 14, 23); g.fillStyle = '#26a378'; g.fillRect(x + 3, y + 8, 10, 16); g.fillStyle = '#7fe0a8'; g.fillRect(x + 3, y + 8, 10, 1); g.fillRect(x + 6, y + 12 + k, 4, 1); g.fillRect(x + 7, y + 11 + k, 2, 6);
    g.fillStyle = INK; g.fillRect(x + 3, y + 2, 10, 5); g.fillStyle = '#7fe0a8'; g.fillRect(x + 4, y + 3, 1, 3); g.fillRect(x + 6, y + 3, 1, 3); g.fillRect(x + 8, y + 3, 1, 3); g.fillRect(x + 10, y + 3, 2, 3);
  }
  L.coins.forEach((c, i) => { if (s.coins >> i & 1) return; const k = [8, 6, 2, 6][(t >> 3) % 4], y = c.y; g.fillStyle = INK; g.fillRect(c.x + 5 - k / 2 - 1, y, k + 2, 11); g.fillStyle = GOLD; g.fillRect(c.x + 5 - k / 2, y + 1, k, 9); g.fillStyle = '#fff0a8'; g.fillRect(c.x + 5 - k / 2, y + 1, 1, 9); });
  if (L.clone && !s.cloned) { const c = L.clone; g.fillStyle = '#ffffff30'; g.fillRect(c.x + 2, c.y, 1, c.h); g.fillRect(c.x + 5, c.y, 1, c.h); g.globalAlpha = 0.28 + (calm ? 0 : 0.1 * Math.sin(t / 20)); drawPlayer(g, { x: c.to[0], y: c.to[1], vx: 0, ground: true, face: 1 }, t, { up: c.g < 0 }); g.globalAlpha = 1; }

  // Aufzug
  s.lifts.forEach((y, i) => { const l = L.lifts[i], yy = Math.round(y); g.fillStyle = '#00000040'; g.fillRect(l.x + 6, 0, 2, yy); g.fillRect(l.x + l.w - 8, 0, 2, yy); box(g, l.x, yy, l.w, 8, '#ffb454'); g.fillStyle = '#ffe0ae'; g.fillRect(l.x + 1, yy + 1, l.w - 2, 1); g.fillStyle = INK; for (let k = 4; k < l.w - 4; k += 8) g.fillRect(l.x + k, yy + 4, 4, 2); });
  s.plats.forEach(p => { const x = Math.round(p.x), y = Math.round(p.y), ww = Math.round(p.w); if (ww < 2) { g.fillStyle = '#5fd38d'; if (t % 60 < 30) g.fillRect(x, y - 8, 2, 14); return; } box(g, x, y, ww, 8, '#5fd38d'); g.fillStyle = '#a8f0c4'; g.fillRect(x + 1, y + 1, ww - 2, 1); g.fillStyle = '#15181e88'; for (let k = 5; k < ww - 6; k += 12) g.fillRect(x + k, y + 4, 7, 2); });

  // Anzeige-Plattformen
  if (L.score) { const c = v.pop?.score > 0 ? CORAL : P.text; outlined(g, scoreText(s), L.score.x, L.score.y, c, P.glow, 2); }
  if (L.hearts) L.hearts.at.forEach((h, i) => {
    const q = s.hearts[i]; if (q < 0) { g.globalAlpha = 0.25; g.fillStyle = INK; if (q > -40) g.fillRect(h[0] + 3, h[1], 12, 1); g.globalAlpha = 1; return; }
    heart(g, h[0] + (q > 0 && !calm ? (t >> 1) % 2 * 2 - 1 : 0), h[1] + (q > 14 ? 1 : 0), q > 0 ? '#ff8f86' : CORAL, '#ffc0b8');
  });
  const nm = s.dyn.find(d => d.id === 'name'); if (nm) outlined(g, L.name_.text, Math.round(nm.x), Math.round(nm.y), P.text, P.glow, 2);
  if (L.bar) {
    const b = L.bar, d = s.dyn.find(q => q.id === 'bar'), ww = d ? Math.round(d.w) : 0;
    g.fillStyle = '#1c294730'; g.fillRect(b.x, b.y, b.w, 12); g.fillStyle = '#1c294766'; for (let x = 0; x < b.w; x += 6) { g.fillRect(b.x + x, b.y + 11, 3, 1); g.fillRect(b.x + x, b.y, 3, 1); }
    if (ww > 1) { box(g, b.x, b.y, ww, 12, CORAL); g.fillStyle = '#ffb3a6'; g.fillRect(b.x + 1, b.y + 1, Math.max(0, ww - 2), 2); g.fillStyle = '#00000018'; for (let x = 6; x < ww - 8; x += 12) g.fillRect(b.x + x, b.y + 3, 6, 8); }
    const tx = `LÄDT … ${Math.min(99, Math.round(ww / b.w * 99))} %`; drawText(g, tx, b.x + 4, b.y + 16, P.text);
  }

  // Laser
  for (const b of L.beams || []) {
    const q = beamRect(s, b), warn = b.on && !q && (s.t + 24) % (b.on + b.off) < 24;
    if (q && q.h > 0) { g.fillStyle = '#ff2d5540'; g.fillRect(b.x - 4, q.y, 8, q.h); g.fillStyle = '#ff2d55'; g.fillRect(b.x - 2, q.y, 4, q.h); g.fillStyle = '#ffe3ea'; g.fillRect(b.x - 1, q.y, 2, q.h); if (!calm) for (let i = 0; i < 3; i++) { g.fillStyle = '#ff9db1'; g.fillRect(b.x - 5 + ((t * 7 + i * 13) % 10), q.y + q.h - 2 - ((t + i * 5) % 6), 1, 1); } }
    else if (warn) { g.fillStyle = '#ff2d5588'; for (let y = b.y; y < H - 48; y += 6) g.fillRect(b.x, y, 1, 3); }
    box(g, b.x - 6, b.y - 4, 12, 8, '#8d93a8'); g.fillStyle = q ? '#ff2d55' : '#4a4f63'; g.fillRect(b.x - 2, b.y + 1, 4, 3);
  }
  for (const m of L.walkers || []) { const q = walkerPos(m, s.t), x = Math.round(q.x), y = q.y; box(g, x, y, 16, 14, '#f4f5ee'); g.fillStyle = CORAL; g.fillRect(x + 1, y + 1, 14, 3); g.fillStyle = INK; g.fillRect(x + 4, y + 6, 2, 3); g.fillRect(x + 10, y + 6, 2, 3); g.fillRect(x + 5, y + 10, 6, 1); if (t % 16 < 8) { g.fillRect(x + 3, y + 13, 3, 1); } else g.fillRect(x + 10, y + 13, 3, 1); }

  // Doppelte und echte Figur
  if (!v.hidePlayer) s.p.forEach((p, i) => {
    drawPlayer(g, p, s.t, { up: gravity(s, p) < 0, split: v.split && !calm ? v.split : i && !calm ? 1 : 0, gold: v.gold, alpha: i ? 0.92 : 1 });
  });
  if (!missing.some(([x, y]) => L.beetle && L.beetle.x >= x && L.beetle.x < x + T && L.beetle.y >= y && L.beetle.y < y + T)) beetle();
  for (const [x, y] of missing) { const n = 8; for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { g.fillStyle = (a + b) % 2 ? '#1a0f1c' : MISS; g.fillRect(x + a * n, y + b * n, n, n); } }
  if (L.beetle && !s.beetle && missing.length) { const b = L.beetle; for (const [x, y] of missing) if (b.x >= x && b.x < x + T && b.y >= y && b.y < y + T) beetle(); }

  // Entwickler als Endgegner und seine Pflaster
  if (L.dev) { const d = L.dev, y = d.y - 12 + (calm ? 0 : Math.round(Math.sin(t / 18) * 2)); g.fillStyle = '#00000030'; g.fillRect(d.x - 9, y + 27, 18, 2); drawDev(g, d.x - 12, y, v.hurt ? 'panic' : 'angry', t); g.fillStyle = INK; g.fillRect(d.x - 14, y + 24, 28, 3); g.fillStyle = '#8d93a8'; g.fillRect(d.x - 13, y + 24, 26, 1); }
  for (const q of s.patches) {
    const x = Math.round(q.x), y = Math.round(q.y);
    if (q.wait > 0) { g.fillStyle = CORAL; g.fillRect(x - 6, 2, 12, 1); for (let k = 0; k < 4; k++) g.fillRect(x - 4 + k, 4 + k, 8 - 2 * k, 1); g.fillStyle = '#ff5d5250'; for (let k = 12; k < 200; k += 8) g.fillRect(x, k, 1, 3); }
    else { g.fillStyle = INK; g.fillRect(x - 8, y - 5, 16, 10); g.fillStyle = '#f0b98a'; g.fillRect(x - 7, y - 4, 14, 8); g.fillStyle = '#ffe0c2'; g.fillRect(x - 3, y - 4, 6, 8); g.fillStyle = '#c98a5c'; g.fillRect(x - 6, y - 2, 1, 1); g.fillRect(x - 6, y + 1, 1, 1); g.fillRect(x + 5, y - 2, 1, 1); g.fillRect(x + 5, y + 1, 1, 1); }
  }

  drawWidgets(g, s, v);
  for (const q of v.parts) { g.globalAlpha = Math.min(1, q.life / 14); g.fillStyle = q.c; g.fillRect(q.x | 0, q.y | 0, q.s, q.s); }
  g.globalAlpha = 1;
}

/* ---------- Menü, Regler und Code zum Anfassen ---------- */

export const menuRows = m => [{ id: 'weiter', label: 'Weiter', x: m.x + 6, y: m.y + 14, w: MENU_W - 12, h: 20 }, { id: 'optionen', label: 'Optionen', x: m.x + 6, y: m.y + 37, w: MENU_W - 12, h: 20 }];

function drawWidgets(g, s, v) {
  const L = s.L, t = v.t;
  if (s.menu?.open) {
    const x = Math.round(s.menu.x), y = Math.round(s.menu.y), a = L.menu.area;
    if (v.drag === 'menu') { g.fillStyle = '#ffffff70'; for (let k = 0; k < a[2] - a[0]; k += 8) { g.fillRect(a[0] + k, a[1], 4, 1); } for (let k = 0; k < a[2] - a[0]; k += 8) if (a[3] + MENU_H < H) g.fillRect(a[0] + k, a[3] + MENU_H, 4, 1); for (let k = 0; k < a[3] + MENU_H - a[1]; k += 8) { g.fillRect(a[0], a[1] + k, 1, 4); g.fillRect(a[2], a[1] + k, 1, 4); } }
    g.fillStyle = '#0a0c1a55'; g.fillRect(x + 3, y + 3, MENU_W, MENU_H); box(g, x, y, MENU_W, MENU_H, '#f4f5ee');
    g.fillStyle = v.drag === 'menu' ? CORAL : '#2456c9'; g.fillRect(x + 1, y + 1, MENU_W - 2, 11); g.fillStyle = '#ffffff70'; g.fillRect(x + 1, y + 1, MENU_W - 2, 1);
    drawText(g, 'PAUSE', x + 6, y + 3, '#fff'); grip(g, x + MENU_W - 14, y + 4, '#ffffffcc');
    for (const r of menuRows({ x, y })) { box(g, r.x, r.y, r.w, r.h, '#dfe3dc', '#8d93a8'); drawText(g, r.label, r.x + (r.w - textWidth(r.label)) / 2, r.y + 6, INK); }
  }
  if (L.slider) {
    const { x, y } = L.slider, k = Math.round(6 + s.slider * (SLIDER_W - 24));
    box(g, x, y, SLIDER_W, SLIDER_H, '#f4f5ee'); drawText(g, 'LAUTSTÄRKE', x + 5, y + 4, INK); const pc = Math.round(s.slider * 100) + ' %'; drawText(g, pc, x + SLIDER_W - 5 - textWidth(pc), y + 4, '#2456c9');
    g.fillStyle = '#b9c0bb'; g.fillRect(x + 6, y + 17, SLIDER_W - 12, 4); g.fillStyle = '#2456c9'; g.fillRect(x + 6, y + 17, k, 4);
    box(g, x + k, y + 13, 12, 11, v.drag === 'slider' ? CORAL : '#ffb454'); g.fillStyle = INK; g.fillRect(x + k + 4, y + 16, 1, 5); g.fillRect(x + k + 7, y + 16, 1, 5);
  }
  if (L.panel) {
    const [x, y] = L.panel, h = PANEL_HEAD + L.vars.length * PANEL_ROW + 2;
    g.fillStyle = '#00000060'; g.fillRect(x + 3, y + 3, PANEL_W, h); box(g, x, y, PANEL_W, h, '#1f242e', '#6fb1ff'); g.fillStyle = '#2b3341'; g.fillRect(x + 1, y + 1, PANEL_W - 2, PANEL_HEAD - 2);
    drawText(g, L.exclusive ? 'fehler.js  –  genau einer an' : L.shared ? 'speicher.js  –  Summe bleibt 6' : 'quelltext.js', x + 5, y + 2, '#8b93a5');
    L.vars.forEach((q, i) => {
      const yy = y + PANEL_HEAD + i * PANEL_ROW + 6, val = String(s.vars[q.key]); let xx = drawText(g, q.label, x + 6, yy, v.pop?.var > 0 && v.popKey === q.key ? '#fff' : '#6fb1ff');
      xx = drawText(g, '=', xx + 3, yy, '#e8ecf2'); drawText(g, val, xx + 3, yy, val === 'aus' ? '#8b93a5' : '#ff8f6b');
    });
    for (const b of panelButtons(L)) { const q = L.vars.find(z => z.key === b.key); box(g, b.x + 1, b.y + 1, b.w - 2, b.h - 2, v.press === b.key + b.dir ? CORAL : '#3a4353', '#6fb1ff'); const lb = b.label === 'swap' ? (L.exclusive && s.vars[q.key] === 'an' ? 'aktiv' : 'ändern') : b.label; if (b.label === '+' || b.label === '-') { g.fillStyle = CREAM; const cx = b.x + (b.w >> 1), cy = b.y + 10; g.fillRect(cx - 4, cy - 1, 9, 2); if (b.label === '+') g.fillRect(cx - 1, cy - 5, 2, 10); } else drawText(g, lb, b.x + (b.w - textWidth(lb)) / 2, b.y + 6, lb === 'aktiv' ? '#5fd38d' : CREAM); }
  }
}

/* ---------- Leiste, Störungen, Übergang ---------- */

export function drawBar(g, v) {
  g.fillStyle = INK; g.fillRect(0, 0, VW, BAR); g.fillStyle = '#2a2e3d'; g.fillRect(0, BAR - 1, VW, 1);
  g.fillStyle = '#2a2e3d'; g.fillRect(3, 2, 24, 24); drawDev(g, 3, 2, v.mood, v.t);
  const lines = v.lines; let left = v.shown;
  const y0 = lines.length > 2 ? 1 : lines.length > 1 ? 5 : 10;
  lines.forEach((l, i) => { if (left > 0) drawText(g, l.slice(0, left), 33, y0 + i * (lines.length > 2 ? 9 : 11), v.tip ? GOLD : CREAM); left -= l.length; });
  if (v.info) {
    const [a, b] = v.info; g.fillStyle = '#2a2e3d'; g.fillRect(VW - 116, 4, 1, 20);
    drawText(g, a, VW - 110, 5, '#9aa1b5'); drawText(g, b, VW - 110, 16, CREAM); if (v.hasBeetle) drawBeetle(g, VW - 16, 13, v.beetle ? v.t : 0, 1, !v.beetle);
  }
}
export const barLines = str => wrap(str, 324);

export function glitch(g, canvas, amount, t) { // verschiebt ein paar Bildzeilen, ohne die Helligkeit zu ändern
  const n = Math.ceil(amount * 7);
  for (let i = 0; i < n; i++) {
    const a = Math.sin(t * 1.7 + i * 91.7) * 43758.5, r = a - Math.floor(a), b = Math.sin(t * 0.9 + i * 37.1) * 9631.3, q = b - Math.floor(b);
    const y = BAR + Math.floor(r * (H - 20)), h = 3 + Math.floor(q * 11), d = Math.round((q - 0.5) * 18 * amount);
    if (d) { g.drawImage(canvas, 0, y, VW, h, d, y, VW, h); g.fillStyle = d > 0 ? CYAN : CORAL; g.globalAlpha = 0.22; g.fillRect(d > 0 ? 0 : VW + d, y, Math.abs(d), h); g.globalAlpha = 1; }
  }
}
export function wipe(g, k, color) { // k 1 = verdeckt, 0 = offen
  g.fillStyle = color;
  for (let i = 0; i < 17; i++) { const d = ((i * 7) % 17) / 17, q = Math.max(0, Math.min(1, k * 1.8 - d * 0.8)); const w = Math.round(VW * q / 8) * 8; if (w) g.fillRect(i % 2 ? VW - w : 0, BAR + i * 16, w, 16); }
}

export function drawTitle(g, t, calm, gold) {
  g.save(); g.translate(0, BAR); drawBackground(g, 0, 4);
  const P = PAL[0], r = rng(5);
  for (let c = 0; c < COLS; c++) for (let b = 14; b < 17; b++) tileArt(g, P, 0, c * T, b * T, [b > 14, true, true, true], r);
  const big = (str, x, y, k, off, spl) => {
    const cx = i => off[i] || 0; if (spl) { drawText(g, str, x - spl, y, CYAN, k, cx); drawText(g, str, x + spl, y, CORAL, k, cx); }
    for (const [a, b] of [[3, 3], [4, 4], [2, 2]]) drawText(g, str, x + a, y + b, '#1c2947', k, cx); drawText(g, str, x, y, CREAM, k, cx);
  };
  const j = !calm && t % 240 < 9 ? 4 : 2, sag = Math.min(1, t / 40);
  big('KAPUTTES', 98, 34, 6, [0, 0, 3, 0, 0, Math.round(11 * sag), 0, 0], j);
  big('SPIEL', 153, 92, 6, [0, 0, 0, 0, 0], j);
  const run = (t * 1.2) % 1040, right = run < 520, x = right ? run - 20 : 1020 - run - 20, hop = Math.max(0, Math.sin(x / 26)) * 26;
  drawPlayer(g, { x, y: 210 - (Math.sin(x / 26) > 0 ? hop : 0), vx: 1.5, ground: Math.sin(x / 26) <= 0, face: right ? 1 : -1 }, t, { gold, split: calm ? 0 : 1 });
  g.restore();
}

export function drawEnding(g, t, calm, gold) {
  g.save(); g.translate(0, BAR); drawBackground(g, 0, 9);
  const P = PAL[0], r = rng(9);
  for (let c = 0; c < COLS; c++) for (let b = 14; b < 17; b++) tileArt(g, P, 0, c * T, b * T, [b > 14, true, true, true], r);
  drawDev(g, 34, 224 - 72, 'happy', t, 3);
  drawPlayer(g, { x: 122, y: 210 - (calm ? 0 : Math.abs(Math.sin(t / 14)) * 12), vx: 0, ground: false, face: -1 }, t, { gold });
  drawBeetle(g, 146, 212, t);
  g.restore();
}
