// Stabilität: viele zufällige Eingaben in allen Leveln. Keine Ausnahme, kein NaN, nie im Block fest.
import { LEVELS, phasesOf } from '../public/js/levels.js';
import { compile, createSim, step, applyUi, W, H, PW, PH } from '../public/js/sim.js';
import { wrap, textWidth } from '../public/js/font.js';
import { DEATHS, BOSS_DEATHS, BEETLE } from '../public/js/levels.js';

let seed = 12345, bad = 0, steps = 0, deaths = 0, wins = 0;
const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const fail = m => { bad++; if (bad < 20) console.log('!!', m); };
const N = +(process.argv[2] || 25000);
for (const lv of LEVELS) phasesOf(lv).forEach((ph, i) => {
  const L = compile(ph); let s = createSim(L), inp = { l: 0, r: 0, j: 0 }, stuck = 0, lx = 0, ly = 0;
  if (!L.start || !L.goal || (!L.beetle && !lv.boss)) fail(`${lv.id}: Start, Ziel oder Käfer fehlt`);
  for (let t = 0; t < N; t++) {
    if (rnd() < 0.08) { const k = rnd(); inp = { l: k < 0.35, r: k > 0.4, j: inp.j }; }
    const was = inp.j; if (rnd() < 0.07) inp.j = !inp.j;
    if (rnd() < 0.03) {
      const k = rnd();
      if (L.menu) applyUi(s, k < 0.3 ? { type: 'menu' } : { type: 'drag', x: rnd() * 600 - 60, y: rnd() * 400 - 60 });
      if (L.slider) applyUi(s, { type: 'slider', v: rnd() * 1.4 - 0.2 });
      if (L.vars) applyUi(s, { type: 'var', key: L.vars[Math.floor(rnd() * L.vars.length)].key, dir: rnd() < 0.5 ? 1 : -1 });
    }
    try { step(s, { ...inp, jp: inp.j && !was }); } catch (e) { fail(`${lv.id}/${i + 1}: ${e.stack}`); s = createSim(L); }
    steps++; s.ev.length = 0;
    for (const p of s.p) {
      if (![p.x, p.y, p.vx, p.vy].every(Number.isFinite)) { fail(`${lv.id}: ungültige Zahl`); s = createSim(L); break; }
      if (p.x < -0.01 || p.x > W - PW + 0.01 || p.y < -0.01) fail(`${lv.id}: außerhalb bei ${p.x},${p.y}`);
    }
    // Steckt die Figur in einem immer festen Feld?
    for (const p of s.p) for (const [a, b] of [[1, 1], [PW - 1, 1], [1, PH - 1], [PW - 1, PH - 1]]) { const ch = L.grid[Math.floor((p.y + b) / 16)]?.[Math.floor((p.x + a) / 16)]; if (ch === '#' || ch === 'M') { fail(`${lv.id}/${i + 1}: Figur steckt im Block bei ${p.x.toFixed(1)},${p.y.toFixed(1)}`); s = createSim(L); break; } }
    if (s.dead) { deaths++; s = createSim(L); } else if (s.done) { wins++; s = createSim(L); }
    if (s.patches.length > 12) fail(`${lv.id}: zu viele Pflaster`);
  }
});
// Passen alle Texte in die Nachrichtenleiste?
const texts = [...DEATHS, ...BOSS_DEATHS, ...BEETLE, ...LEVELS.flatMap(l => [l.start, l.win, ...l.tips, ...phasesOf(l).flatMap(p => [p.say, ...(p.tips || [])])])].filter(Boolean);
for (const t of texts) if (wrap(t, 324).length > 3) fail('Text zu lang: ' + t);
for (const l of LEVELS) if (textWidth(l.name) > 108) fail(`Levelname zu lang: ${l.name} (${textWidth(l.name)})`);
for (const l of LEVELS) for (const p of phasesOf(l)) if (l.boss ? p.tips.length !== 2 : l.tips.length !== 2) fail(l.id + ': zwei Tipps nötig');
console.log(`${steps} Schritte, ${deaths} Fehlversuche, ${wins} zufällige Siege, ${texts.length} Texte geprüft: ${bad ? bad + ' Problem(e)' : 'alles stabil'}`);
process.exitCode = bad ? 1 : 0;
