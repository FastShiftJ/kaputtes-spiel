// Prüft jedes Level mit der echten Spiellogik:
//   ziel     lösbar mit Reserve: 2 Pixel Abstand zu allen Gefahren und nur alle 0,15 s eine neue Taste
//   käfer    goldener Käfer erreichbar und danach das Ziel
//   ohneBug  mit "reparierten" Fehlern NICHT lösbar, der Bug ist also wirklich die Lösung
// Aufruf: node test/loesbar.mjs            gespeicherte Lösungen nachspielen (schnell)
//         node test/loesbar.mjs --suche    alle Lösungen neu suchen und speichern
//         node test/loesbar.mjs --suche 2-4 3-1    nur diese Level
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { LEVELS, phasesOf } from '../public/js/levels.js';
import { compile, ROWS, COLS } from '../public/js/sim.js';
import { solve, replay } from './solver.mjs';
import { HINTS } from './hints.mjs';

const FILE = new URL('./loesungen.json', import.meta.url);
const parts = LEVELS.flatMap(lv => phasesOf(lv).map((ph, i) => ({ id: lv.phases ? `${lv.id}/${i + 1}` : lv.id, lv: lv.id, ph })));
const KINDS = { ziel: { margin: 2, grain: 9 }, käfer: { margin: 1, beetle: true, grain: 9 }, ohneBug: { fixed: true } };

if (!isMainThread) {
  parentPort.on('message', ({ id, kind }) => {
    const L = compile(parts.find(p => p.id === id).ph), t0 = Date.now(), h = HINTS[id] || {};
    const r = solve(L, { ...KINDS[kind], hints: { ...h, via: (kind === 'käfer' && h.viaB) || h.via }, max: 6e5 });
    const ok = r.ok && replay(L, r.plan).done;
    parentPort.postMessage({ id, kind, ok, limit: !!r.limit, tried: r.tried, frames: r.frames, plan: r.plan, ms: Date.now() - t0 });
  });
} else {
  const args = process.argv.slice(2), search = args.includes('--suche'), only = args.filter(a => !a.startsWith('--'));
  let bad = 0;
  const saved = existsSync(FILE) ? JSON.parse(readFileSync(FILE)) : {};
  const list = parts.filter(p => !only.length || only.includes(p.id) || only.includes(p.lv));
  for (const p of parts) if (p.ph.map.length !== ROWS || p.ph.map.some(r => r.length !== COLS)) { console.log(p.id, 'Karte hat falsche Größe', p.ph.map.map(r => r.length).join()); bad++; }
  if (!search) {
    for (const p of list) {
      const L = compile(p.ph), e = saved[p.id] || {};
      const z = !!e.ziel && replay(L, e.ziel, { margin: 2 }).done;
      let k = true;
      if (L.beetle) { const s = e['käfer'] && replay(L, e['käfer'], { margin: 1 }); k = !!s && s.done && s.beetle; }
      if (!z || !k) bad++;
      console.log(`${p.id.padEnd(6)} Ziel ${z ? 'ok' : 'FEHLT'}   Käfer ${L.beetle ? (k ? 'ok' : 'FEHLT') : '-'}   ohne Bug ${e.ohneBug || '?'}`);
      if (e.ohneBug !== 'unlösbar') bad++;
    }
  } else {
    const jobs = list.flatMap(p => Object.keys(KINDS).filter(k => k !== 'käfer' || compile(p.ph).beetle).map(kind => ({ id: p.id, kind })));
    const res = {};
    await new Promise(done => {
      let open = 0;
      const next = w => { const j = jobs.shift(); if (j) { open++; w.postMessage(j); } else { w.terminate(); if (!open) done(); } };
      for (let i = 0; i < Math.min(availableParallelism(), jobs.length || 1); i++) {
        const w = new Worker(new URL(import.meta.url), { resourceLimits: { maxOldGenerationSizeMb: 3500 } });
        w.on('error', e => { console.log('Arbeiter abgebrochen:', e.message); open--; bad++; if (!open) done(); });
        w.on('message', r => {
          open--;
          const want = r.kind === 'ohneBug' ? !r.ok && !r.limit : r.ok;
          if (!want) bad++;
          (saved[r.id] ||= {})[r.kind] = r.kind === 'ohneBug' ? (want ? 'unlösbar' : r.limit ? 'offen' : 'lösbar') : want ? r.plan : undefined;
          console.log(`${want ? '   ' : '!! '}${r.id.padEnd(6)} ${r.kind.padEnd(8)} ${r.ok ? 'gelöst in ' + (r.frames / 60).toFixed(1) + ' s' : r.limit ? 'abgebrochen' : 'unlösbar'}  (${r.tried} Zustände, ${r.ms} ms)`);
          next(w);
        });
        next(w);
      }
    });
    const sorted = {}; for (const p of parts) if (saved[p.id]) sorted[p.id] = saved[p.id];
    writeFileSync(FILE, JSON.stringify(sorted));
  }
  console.log(bad ? `\n${bad} Problem(e)` : '\nAlles in Ordnung');
  process.exitCode = bad ? 1 : 0;
}
