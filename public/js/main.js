import { compile, createSim, step, applyUi, panelButtons, MENU_W, MENU_H, SLIDER_W, SLIDER_H, W, H } from './sim.js';
import { LEVELS, WORLDS, phasesOf, DEATHS, BOSS_DEATHS, BEETLE } from './levels.js';
import * as R from './render.js';
import * as A from './audio.js';
import * as S from './save.js';

const $ = id => document.getElementById(id);
const canvas = $('game'), out = canvas.getContext('2d', { alpha: false });
const low = document.createElement('canvas'); low.width = R.VW; low.height = R.VH;
const g = low.getContext('2d', { alpha: false });
const WALL = ['#1d2b4a', '#123a52', '#3a2036', '#121030', '#0f1217'];

let mode = 'title', overlay = null, back = null, tick = 0;
let cur = null; // laufendes Level
const input = { l: false, r: false, j: false, edge: false };
const view = { t: 0, world: 0, calm: S.data.opts.calm, static: null, parts: [], split: 0, pop: { score: 0, var: 0 }, popKey: '', drag: null, press: null, mood: 'sorry', lines: [], shown: 0, tip: false, info: null, glitch: 0, wipe: 0, gold: false };
let msgAge = 1e9;

/* ---------- Nachrichten des Entwicklers ---------- */
function say(text, mood = 'sorry', tip = false) { view.lines = R.barLines(text); view.shown = view.calm ? 999 : 0; view.mood = mood; view.tip = tip; msgAge = 0; }

/* ---------- Level ---------- */
function startLevel(i, phase = 0) {
  mode = 'play'; i = Math.max(0, Math.min(LEVELS.length - 1, i));
  cur = { i, lv: LEVELS[i], phase, fails: 0, time: 0, tip: 0, beetle: false, sim: null, wait: 0, win: 0 };
  S.data.last = i; S.data.levels[i].tries++; S.save();
  loadPhase(phase); show(null);
  say(cur.lv.start, cur.lv.boss ? 'angry' : 'sorry');
  $('b-tip').hidden = true;
}
function loadPhase(phase) {
  cur.phase = phase; const ph = phasesOf(cur.lv)[phase];
  cur.L = compile(ph); view.world = ph.world ?? cur.lv.world;
  view.static = R.buildStatic(cur.L, view.world, cur.i * 7 + phase);
  document.body.style.setProperty('--wall', WALL[view.world]);
  A.play(cur.lv.boss ? 5 : view.world);
  view.wipe = view.calm ? 0 : 1; resetSim();
}
function resetSim() {
  cur.sim = createSim(cur.L, { beetle: cur.beetle }); cur.wait = 0; cur.win = 0; view.parts.length = 0; view.split = 0; view.hurt = false; view.hidePlayer = false; view.drag = null; drags.clear(); input.edge = false;
  view.gold = S.data.levels.every(l => l.beetle); info();
}
function info() {
  const d = S.data.levels[cur.i];
  view.info = [cur.lv.name, `${cur.lv.id}  Versuch ${d.tries}`]; view.hasBeetle = true;
  view.beetle = d.beetle || cur.beetle || cur.sim.beetle;
}
function retry() { S.data.levels[cur.i].tries++; S.save(); resetSim(); }
function restart() { if (mode === 'play' && !overlay && !cur.win) { A.sound('click'); retry(); } }

function died() {
  cur.wait = 24; cur.fails++; view.glitch = 1; view.hidePlayer = true;
  if (msgAge > 170 && (cur.fails % 2 || cur.fails < 3)) {
    const list = cur.lv.boss ? BOSS_DEATHS : DEATHS;
    say(list[(cur.fails * 5 + cur.i * 3) % list.length].replace('{n}', S.data.levels[cur.i].tries + (cur.lv.boss ? 0 : cur.i % 2 ? 0 : 4000)), cur.lv.boss ? 'happy' : cur.fails % 3 ? 'sorry' : 'panic');
  }
}
function offerTip() {
  const n = cur.fails >= 7 ? 2 : cur.fails >= 3 || cur.time > 60 * 70 ? 1 : 0, b = $('b-tip');
  if (n > (cur.offer || 0)) { cur.offer = n; b.hidden = false; b.classList.remove('fresh'); void b.offsetWidth; b.classList.add('fresh'); }
}
function showTip() {
  if (mode !== 'play' || $('b-tip').hidden) return;
  const tips = phasesOf(cur.lv)[cur.phase].tips || cur.lv.tips;
  cur.tip = cur.offer >= 2 ? (cur.tip === 1 ? 2 : 1) : 1; if (cur.offer >= 2 && !cur.seen) { cur.tip = 2; cur.seen = true; }
  say(tips[cur.tip - 1], 'happy', true); A.sound('click');
}
function won() {
  view.split = 3; view.glitch = 0.6;
  const last = phasesOf(cur.lv).length - 1;
  if (cur.phase < last) { cur.win = 1; view.hurt = true; A.sound('hit'); say(phasesOf(cur.lv)[cur.phase + 1].say, 'panic'); return; }
  cur.win = 1; const d = S.data.levels[cur.i]; d.done = true; if (cur.sim.beetle) d.beetle = true;
  S.data.unlocked = Math.max(S.data.unlocked, Math.min(LEVELS.length - 1, cur.i + 1)); if (cur.lv.boss) S.data.ended = true; S.save();
  A.sound(cur.lv.boss ? 'hit' : 'win'); if (cur.lv.boss) view.hurt = true; info();
  say(cur.lv.win, cur.lv.boss ? 'happy' : 'panic');
}
function advance() {
  if (cur.phase < phasesOf(cur.lv).length - 1) { cur.beetle = cur.sim.beetle; const p = cur.phase + 1; cur.fails = 0; cur.offer = 0; cur.seen = false; cur.time = 0; $('b-tip').hidden = true; loadPhase(p); return; }
  if (cur.lv.boss) return ending();
  startLevel(cur.i + 1);
}

function burst(x, y, n, colors, v = 2.4) {
  if (view.calm) n = Math.ceil(n / 4);
  for (let i = 0; i < n && view.parts.length < 220; i++) { const a = Math.random() * 6.283, q = (0.3 + Math.random() * 0.7) * v; view.parts.push({ x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q - 0.6, s: 1 + (Math.random() * 3 | 0), c: colors[i % colors.length], life: 16 + Math.random() * 22, gy: 0.08 }); }
}
const RGB = ['#ff5d52', '#35d6d0', '#fff3d9'];
function events(s) {
  for (const e of s.ev) {
    switch (e.k) {
      case 'jump': A.sound('jump'); burst(e.x, e.y, 5, ['#ffffff', '#fff3d9'], 1); break;
      case 'land': A.sound('land'); burst(e.x, e.y, 5, ['#ffffff'], 0.9); break;
      case 'coin': A.sound('coin'); view.pop.score = 26; burst(e.x, e.y, 14, ['#ffc53d', '#fff0a8']); break;
      case 'beetle': A.sound('beetle'); burst(e.x, e.y, 26, ['#ffc53d', '#fff0a8', '#ffffff']); info(); say(BEETLE[cur.i % BEETLE.length], 'panic'); break;
      case 'die': A.sound('die'); burst(e.x, e.y, 34, RGB, 3.2); died(); break;
      case 'win': won(); burst(e.x + 5, e.y + 7, 26, RGB); break;
      case 'flip': A.sound('flip'); view.split = 4; view.glitch = Math.max(view.glitch, 0.5); break;
      case 'clone': A.sound('clone'); view.glitch = 0.7; burst(e.x + 5, e.y + 7, 20, RGB); break;
      case 'splat': A.sound('splat'); burst(e.x, e.y, 8, ['#f0b98a', '#ffe0c2'], 1.4); break;
      case 'var': A.sound('var'); view.pop.var = 20; view.glitch = Math.max(view.glitch, 0.4); break;
      default: A.sound(e.k);
    }
  }
  s.ev.length = 0;
}

/* ---------- Ablauf ---------- */
function update() {
  tick++; view.t++; msgAge++;
  const total = view.lines.reduce((n, l) => n + l.length, 0); if (view.shown < total) view.shown += 1.4;
  view.glitch = Math.max(0, view.glitch - 0.05); view.split = Math.max(0, view.split - 0.2); view.wipe = Math.max(0, view.wipe - 0.055);
  view.pop.score = Math.max(0, view.pop.score - 1); view.pop.var = Math.max(0, view.pop.var - 1);
  for (const p of view.parts) { p.x += p.vx; p.y += p.vy; p.vy += p.gy; p.life--; }
  if (view.parts.length) view.parts = view.parts.filter(p => p.life > 0);
  if (mode !== 'play') { input.edge = false; return; }
  if (cur.wait > 0) { if (--cur.wait === 0 || (input.edge && cur.wait < 12)) { const held = input.edge; retry(); input.edge = held; } return; }
  if (cur.win) { cur.win++; const quick = phasesOf(cur.lv).length > 1 && cur.phase < phasesOf(cur.lv).length - 1; if (cur.win > (quick ? 80 : 150) || (input.edge && cur.win > 30)) { input.edge = false; advance(); } return; }
  cur.time++;
  const s = cur.sim; step(s, { l: input.l, r: input.r, j: input.j, jp: input.edge }); input.edge = false;
  if (cur.L.slider) A.setDuck(0.25 + 0.9 * s.slider); else A.setDuck(1);
  if (view.world >= 2 && !view.calm && tick % 420 === 0) view.glitch = 0.35;
  events(s); if (tick % 30 === 0 || cur.fails > 2) offerTip();
}

function draw() {
  if (mode === 'title') { R.drawTitle(g, view.t, view.calm, view.gold); }
  else if (mode === 'ending') { R.drawEnding(g, view.t, view.calm, view.gold); }
  else { g.save(); g.translate(0, R.BAR); g.beginPath(); g.rect(0, 0, W, H); g.clip(); R.drawWorld(g, cur.sim, view); g.restore(); }
  if (view.glitch > 0.02 && !view.calm) R.glitch(g, low, view.glitch, view.t >> 1);
  if (view.wipe > 0) R.wipe(g, view.wipe, '#14161f');
  R.drawBar(g, view);
  out.imageSmoothingEnabled = false; out.drawImage(low, 0, 0, canvas.width, canvas.height);
}

let last = 0, acc = 0, crashes = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (manual) return;
  let dt = now - last; last = now;
  if (!(dt > 0) || dt > 250) dt = 16.67;
  if (Math.abs(dt - 16.67) < 2.2) dt = 1000 / 60; // gleichmäßig auf 60-Hz-Bildschirmen
  acc = Math.min(acc + dt, 100);
  let moved = false;
  try {
    while (acc >= 1000 / 60 - 0.01) { acc -= 1000 / 60; if (!overlay) { update(); moved = true; } }
    if (moved || overlay || dirty) { draw(); dirty = false; }
    if (moved && tick % 600 === 0) crashes = 0;
  } catch (e) { recover(e); }
}
let dirty = true;
// Auffangnetz: Ein unerwarteter Fehler beendet nie das Spiel, sondern startet das Level sauber neu.
function recover(e) {
  console.error(e); acc = 0;
  try { if (++crashes < 3 && mode === 'play') { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; loadPhase(cur.phase); } else { crashes = 0; title(); } } catch (e2) { console.error(e2); mode = 'title'; }
}

/* ---------- Bildschirme ---------- */
const SCREENS = ['title', 'pause', 'levels', 'options', 'ending'];
function show(name) {
  overlay = name === 'pause' || name === 'levels' || name === 'options' ? name : null;
  for (const id of SCREENS) $(id).hidden = !(id === name || (!overlay && id === mode));
  $('tools').hidden = mode !== 'play' || !!overlay; showTouch();
  A.setPaused(!!overlay); clearInput(); dirty = true;
  const f = !$(name || mode)?.hidden && $(name || mode)?.querySelector('.now, button.big, button'); if (f && f.offsetParent !== undefined && keyboard) f.focus({ preventScroll: true }); else document.activeElement?.blur?.();
}
function title() {
  mode = 'title'; cur = null; view.world = 0; view.info = null; view.parts = []; view.t = 0; view.wipe = 0; view.gold = S.data.levels.every(l => l.beetle);
  document.body.style.setProperty('--wall', WALL[0]); A.setDuck(1); A.play(0);
  const fresh = S.data.levels.every(l => !l.done);
  $('t-play').textContent = fresh ? 'Spielen' : 'Weiterspielen';
  say(fresh ? 'Willkommen! Das Spiel ist fast fertig. Bitte nirgends draufdrücken, gegenlehnen oder hinschauen.' : S.data.ended ? 'Ach, du wieder. Alles ist noch genauso kaputt, wie du es magst.' : 'Willkommen zurück! Ich habe in der Zwischenzeit nichts verbessert. Versprochen.');
  show(null);
}
function ending() {
  mode = 'ending'; view.info = null; view.wipe = view.calm ? 0 : 1; A.play(0); A.setDuck(1);
  const t = S.data.levels.reduce((n, l) => n + l.tries, 0), b = S.data.levels.filter(l => l.beetle).length;
  view.gold = b === 30;
  $('e-stats').textContent = `${t} ${t === 1 ? 'Versuch' : 'Versuche'}, ${b} von 30 goldenen Käfern. ` + (b === 30 ? 'Alle Käfer gefunden: Deine Figur trägt ab jetzt Gold.' : 'Wer alle findet, bekommt einen goldenen Schal.');
  document.body.style.setProperty('--wall', WALL[0]);
  say('Und das hier? Das ist auch kein Fehler. Das ist das Ende.', 'happy'); show(null);
}
function levelsScreen() {
  const d = S.data, grid = $('l-grid'); grid.textContent = '';
  $('l-sum').textContent = `${d.levels.filter(l => l.done).length} von 30 geschafft, ${d.levels.filter(l => l.beetle).length} goldene Käfer`;
  const COLOR = [['#9fdfd8', '#14161f'], ['#1f6f8b', '#fff'], ['#f39253', '#14161f'], ['#2c2565', '#ecffa6'], ['#1f242e', '#e8ecf2']];
  WORLDS.forEach((w, i) => {
    const row = document.createElement('div'); row.className = 'world'; row.style.setProperty('--c', COLOR[i][0]); row.style.setProperty('--t', COLOR[i][1]);
    const head = document.createElement('div'), h = document.createElement('h3'), p = document.createElement('p'); h.textContent = `Welt ${i + 1}: ${w.name}`; p.textContent = w.bug; head.append(h, p);
    const six = document.createElement('div'); six.className = 'six';
    for (let k = 0; k < 6; k++) {
      const n = i * 6 + k, q = d.levels[n], b = document.createElement('button'), open = n <= d.unlocked;
      b.disabled = !open; b.textContent = LEVELS[n].id; b.setAttribute('aria-label', `Level ${LEVELS[n].id}, ${open ? LEVELS[n].name : 'noch gesperrt'}${q.done ? ', geschafft' : ''}${q.beetle ? ', Käfer gefunden' : ''}`); b.title = open ? LEVELS[n].name : 'Noch gesperrt';
      const s = document.createElement('small'); s.textContent = q.done ? 'geschafft' : open ? 'offen' : 'gesperrt'; b.append(s);
      if (n === (cur ? cur.i : d.unlocked)) b.classList.add('now');
      if (q.beetle) { const c = document.createElement('canvas'); c.width = c.height = 12; c.className = 'bug'; c.style.background = 'none'; R.drawBeetle(c.getContext('2d'), 0, 0, 0); b.append(c); }
      b.onclick = () => { A.unlock(); A.sound('click'); startLevel(n); }; six.append(b);
    }
    row.append(head, six); grid.append(row);
  });
}
function optionsScreen() { const o = S.data.opts; $('o-music').value = o.music * 100; $('o-sfx').value = o.sfx * 100; $('o-calm').checked = o.calm; $('o-reset').textContent = 'Fortschritt löschen'; sure = false; }
let sure = false;
function open(name) { back = overlay || null; if (name === 'levels') levelsScreen(); if (name === 'options') optionsScreen(); if (name === 'pause') $('p-where').textContent = `Level ${cur.lv.id}: ${cur.lv.name}`; show(name); }
function goBack() { const b = back === 'pause' ? 'pause' : mode === 'play' ? 'pause' : null; back = null; if (b === 'pause') open('pause'); else show(null); }
function pausePressed() {
  if (mode !== 'play') return;
  if (overlay) { overlay === 'pause' ? show(null) : goBack(); return; }
  if (cur.sim.menu && !cur.sim.dead && !cur.win) { applyUi(cur.sim, { type: 'menu' }); drags.clear(); view.drag = null; events(cur.sim); return; } // Welt 2: Die Pause pausiert nicht
  if (cur.win) return;
  A.sound('open'); open('pause');
}
function soundIcon() { const m = S.data.opts.mute; $('b-sound').setAttribute('aria-pressed', m); $('b-sound').setAttribute('aria-label', m ? 'Ton an' : 'Ton aus'); }
function toggleSound() { S.data.opts.mute = !S.data.opts.mute; S.save(); A.setOptions(S.data.opts); soundIcon(); A.sound('click'); }

const DO = { resume: () => show(null), restart: () => { show(null); restart(); }, levels: () => open('levels'), options: () => open('options'), title, back: goBack };
document.querySelectorAll('[data-do]').forEach(b => b.addEventListener('click', () => { A.unlock(); A.sound('click'); DO[b.dataset.do](); }));
$('t-play').onclick = () => { A.unlock(); A.sound('click'); startLevel(S.data.levels[S.data.last].done ? S.data.unlocked : S.data.last); };
$('t-levels').onclick = () => { A.unlock(); A.sound('click'); open('levels'); };
$('t-options').onclick = () => { A.unlock(); A.sound('click'); open('options'); };
$('b-pause').onclick = pausePressed; $('b-restart').onclick = restart; $('b-sound').onclick = toggleSound; $('b-tip').onclick = showTip;
$('o-music').oninput = e => { S.data.opts.music = e.target.value / 100; A.setOptions(S.data.opts); S.save(); };
$('o-sfx').oninput = e => { S.data.opts.sfx = e.target.value / 100; A.setOptions(S.data.opts); S.save(); };
$('o-sfx').onchange = () => A.sound('coin');
$('o-calm').onchange = e => { S.data.opts.calm = view.calm = e.target.checked; S.save(); };
$('o-reset').onclick = () => { if (!sure) { sure = true; $('o-reset').textContent = 'Wirklich alles löschen?'; return; } S.reset(); view.gold = false; title(); };
$('tools').addEventListener('click', () => { A.unlock(); document.activeElement?.blur?.(); });

/* ---------- Tastatur ---------- */
let keyboard = !matchMedia('(pointer: coarse)').matches, touch = !keyboard;
const KEYS = { KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', Space: 'j', ArrowUp: 'j', KeyW: 'j' }, held = new Set();
function sync() { const pads = new Set([...padPointers.values()]); const on = k => pads.has(k) || [...held].some(c => KEYS[c] === k); input.l = on('l'); input.r = on('r'); input.j = on('j'); document.querySelectorAll('.pad').forEach(p => p.classList.toggle('down', pads.has(p.dataset.k))); }
function clearInput() { held.clear(); padPointers.clear(); input.edge = false; sync(); }
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  A.unlock(); keyboard = true; if (touch) { touch = false; showTouch(); }
  if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); if (!e.repeat) { if (mode === 'play') pausePressed(); else if (overlay) goBack(); } return; }
  if (e.code === 'KeyM' && !e.repeat) return toggleSound();
  if (overlay) return;
  if (mode === 'title') { if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat && !(document.activeElement instanceof HTMLButtonElement)) { e.preventDefault(); $('t-play').click(); } return; }
  if (mode !== 'play') return;
  if (KEYS[e.code]) { e.preventDefault(); if (!e.repeat) { held.add(e.code); if (KEYS[e.code] === 'j') input.edge = true; sync(); } }
  else if (e.repeat) return;
  else if (e.code === 'KeyR') restart();
  else if (e.code === 'KeyT') showTip();
});
addEventListener('keyup', e => { if (held.delete(e.code)) sync(); });
addEventListener('blur', clearInput);

/* ---------- Touch-Knöpfe ---------- */
const padPointers = new Map();
function padAt(x, y) {
  let best = null, dist = 26; // großzügige Trefferfläche um jeden Knopf
  for (const p of document.querySelectorAll('.pad')) { const q = p.getBoundingClientRect(), d = Math.hypot(Math.max(q.left - x, 0, x - q.right), Math.max(q.top - y, 0, y - q.bottom)); if (d < dist) { dist = d; best = p.dataset.k; } }
  return best;
}
$('touch').addEventListener('pointerdown', e => { e.preventDefault(); A.unlock(); const k = padAt(e.clientX, e.clientY); if (!k) return; try { e.target.releasePointerCapture?.(e.pointerId); } catch { /* egal */ } padPointers.set(e.pointerId, k); if (k === 'j') input.edge = true; sync(); });
addEventListener('pointermove', e => { if (!padPointers.has(e.pointerId)) return; const k = padAt(e.clientX, e.clientY), was = padPointers.get(e.pointerId); if (k && k !== was && k !== 'j' && was !== 'j') { padPointers.set(e.pointerId, k); sync(); } });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (padPointers.delete(e.pointerId)) sync(); });
addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && !touch) { touch = true; keyboard = false; showTouch(); } }, true);
function showTouch() { $('touch').hidden = !(touch && mode === 'play' && !overlay); layout(); }
document.addEventListener('contextmenu', e => { if (e.target.closest('#app')) e.preventDefault(); });
document.addEventListener('gesturestart', e => e.preventDefault());
$('app').addEventListener('touchmove', e => { if (!e.target.closest('.screen')) e.preventDefault(); }, { passive: false });
$('app').addEventListener('touchstart', e => { if (e.target.closest('.pad, canvas')) e.preventDefault(); }, { passive: false });

/* ---------- Ziehen im Spielfeld mit Maus und Finger ---------- */
const drags = new Map();
function local(e) { const q = canvas.getBoundingClientRect(); return { x: (e.clientX - q.left) / q.width * R.VW, y: (e.clientY - q.top) / q.height * R.VH - R.BAR }; }
const within = (p, x, y, w, h, m = 0) => p.x >= x - m && p.x <= x + w + m && p.y >= y - m && p.y <= y + h + m;
canvas.addEventListener('pointerdown', e => {
  A.unlock(); if (mode !== 'play' || overlay || cur.win || cur.sim.dead) return;
  const s = cur.sim, L = cur.L, p = local(e), pad = e.pointerType === 'mouse' ? 2 : 9;
  const grab = d => { drags.set(e.pointerId, d); view.drag = d.k; try { canvas.setPointerCapture(e.pointerId); } catch { /* egal */ } e.preventDefault(); };
  for (const b of panelButtons(L)) if (within(p, b.x, b.y, b.w, b.h)) { applyUi(s, { type: 'var', key: b.key, dir: b.dir }); view.popKey = b.key; view.press = b.key + b.dir; setTimeout(() => { view.press = null; }, 130); events(s); e.preventDefault(); return; }
  if (L.slider && within(p, L.slider.x, L.slider.y, SLIDER_W, SLIDER_H, pad)) { grab({ k: 'slider' }); return move(e); }
  if (s.menu?.open && within(p, s.menu.x, s.menu.y, MENU_W, MENU_H, pad)) { grab({ k: 'menu', dx: p.x - s.menu.x, dy: p.y - s.menu.y, sx: p.x, sy: p.y, moved: false }); }
});
function move(e) {
  const d = drags.get(e.pointerId); if (!d || !cur) return;
  const p = local(e), s = cur.sim;
  if (d.k === 'slider') applyUi(s, { type: 'slider', v: (p.x - cur.L.slider.x - 12) / (SLIDER_W - 24) });
  else { if (Math.hypot(p.x - d.sx, p.y - d.sy) > 4) d.moved = true; if (d.moved) applyUi(s, { type: 'drag', x: p.x - d.dx, y: p.y - d.dy }); }
}
canvas.addEventListener('pointermove', move);
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => {
  const d = drags.get(e.pointerId); if (!d) return; drags.delete(e.pointerId); view.drag = drags.size ? view.drag : null;
  if (d.k === 'menu' && !d.moved && n === 'pointerup' && mode === 'play' && cur.sim.menu?.open) for (const r of R.menuRows(cur.sim.menu)) if (d.dy >= r.y - cur.sim.menu.y && d.dy <= r.y - cur.sim.menu.y + r.h) { A.sound('click'); if (r.id === 'weiter') pausePressed(); else open('pause'); return; }
});

/* ---------- Bildschirmgröße ---------- */
function layout() {
  const cs = getComputedStyle($('app')), it = parseFloat(cs.paddingTop) || 0, ir = parseFloat(cs.paddingRight) || 0, ib = parseFloat(cs.paddingBottom) || 0, il = parseFloat(cs.paddingLeft) || 0;
  const vw = innerWidth - il - ir, vh = innerHeight - it - ib, side = 64, top = 58;
  const a = Math.min((vw - side) / R.VW, vh / R.VH), b = Math.min(vw / R.VW, (vh - top) / R.VH), useSide = a >= b, k = Math.max(0.3, useSide ? a : b);
  const w = Math.round(k * R.VW), h = Math.round(k * R.VH), tools = $('tools'), portrait = vh > vw * 1.1;
  let x = il + (vw - w) / 2, y;
  if (useSide) { x = Math.min(x, il + vw - side - w); y = it + (vh - h) / 2; } else { y = it + top + (touch ? (portrait ? Math.max(0, (vh - top - h) * 0.12) : 0) : (vh - top - h) / 2); }
  x = Math.max(il, Math.round(x)); y = Math.round(y);
  Object.assign(canvas.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
  const res = Math.max(1, Math.min(6, Math.ceil(k * (devicePixelRatio || 1) - 0.05)));
  if (canvas.width !== R.VW * res) { canvas.width = R.VW * res; canvas.height = R.VH * res; }
  tools.className = useSide ? 'side' : '';
  Object.assign(tools.style, useSide ? { left: x + w + 8 + 'px', top: y + 6 + 'px', right: '' } : { left: '', right: ir + Math.max(6, innerWidth - ir - x - w) + 'px', top: Math.max(it + 6, y - 52) + 'px' });
  $('app').style.setProperty('--pad', Math.round(Math.max(62, Math.min(112, Math.min(vw, vh) * (portrait ? 0.24 : 0.185)))) + 'px');
  $('title').classList.toggle('under', portrait); $('title').style.setProperty('--under', y + h + 84 + 'px'); $('title').style.setProperty('--low', Math.max(8, innerHeight - y - h + h * 0.2) + 'px');
  const turn = $('turn'); turn.hidden = !(touch && portrait && mode === 'title'); turn.style.top = y + h + 14 + 'px';
  dirty = true;
}
addEventListener('resize', layout); addEventListener('orientationchange', () => setTimeout(layout, 200)); window.visualViewport?.addEventListener('resize', layout);
document.addEventListener('visibilitychange', () => {
  A.suspend(document.hidden);
  if (document.hidden) { clearInput(); if (mode === 'play' && !overlay && !cur.win) open('pause'); } else last = performance.now();
});
canvas.addEventListener('contextlost', e => e.preventDefault?.()); canvas.addEventListener('contextrestored', () => { dirty = true; });

/* ---------- Prüfmodus für die automatischen Tests (nur mit #test in der Adresse) ---------- */
let manual = false;
if (location.hash === '#test') window.__spiel = {
  manual(on) { manual = on; }, frames(n) { for (let i = 0; i < n; i++) if (!overlay) update(); draw(); }, start: startLevel, phase: p => { cur.fails = 0; loadPhase(p); }, ending, input, crash: recover,
  unlockAll() { S.data.unlocked = 29; }, wipe0() { view.wipe = 0; },
  get state() { return { mode, overlay, level: cur?.i, phase: cur?.phase, win: cur?.win, fails: cur?.fails, sim: cur?.sim, data: S.data, crashes }; },
};

A.setOptions(S.data.opts); soundIcon(); title(); layout(); requestAnimationFrame(frame);
