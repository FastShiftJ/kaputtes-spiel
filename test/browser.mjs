// Spielt im echten Browser alle 30 Level nacheinander durch, mit echten Tasten- und Zeigerereignissen.
// Braucht Playwright (npm i -D playwright). Aufruf: node test/browser.mjs [ziel|käfer]
import { createRequire } from 'node:module';
import http from 'node:http';
import { readFileSync, readFile } from 'node:fs';
import { LEVELS, phasesOf } from '../public/js/levels.js';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = new URL('../public', import.meta.url).pathname, kind = process.argv[2] || 'ziel';
const TYPE = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', woff2: 'font/woff2', png: 'image/png' };
export const serve = () => new Promise(ok => { const s = http.createServer((q, r) => { const p = q.url.split('?')[0].replace(/\/$/, '/index.html'); readFile(root + p, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPE[p.split('.').pop()] || 'text/plain' }); r.end(d); }); }).listen(0, () => ok(s)); });
const plans = JSON.parse(readFileSync(new URL('./loesungen.json', import.meta.url)));
const srv = await serve(), browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1100, height: 760 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && errors.push(m.text()));
await page.goto(`http://localhost:${srv.address().port}/#test`);
await page.waitForFunction(() => window.__spiel);
await page.evaluate(() => {
  __spiel.manual(true);
  const cv = document.getElementById('game'), down = new Set();
  const key = (code, on) => { if (down.has(code) === on) return; on ? down.add(code) : down.delete(code); dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, bubbles: true, cancelable: true })); };
  const ptr = (type, x, y) => { const q = cv.getBoundingClientRect(); cv.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'mouse', clientX: q.left + x / 480 * q.width, clientY: q.top + (y + 28) / 300 * q.height, bubbles: true, cancelable: true })); };
  window.playPlan = (plan, buttons) => {
    for (const [n, mask, ui] of plan) {
      for (const a of ui || []) {
        const s = __spiel.state.sim, L = s.L;
        if (a.type === 'menu') { key('KeyP', true); key('KeyP', false); }
        else if (a.type === 'drag') { const x = s.menu.x + 50, y = s.menu.y + 6; ptr('pointerdown', x, y); ptr('pointermove', x + 6, y + 6); ptr('pointermove', a.x + 50, a.y + 6); ptr('pointerup', a.x + 50, a.y + 6); }
        else if (a.type === 'slider') { const x = L.slider.x + 12 + a.v * 92, y = L.slider.y + 18; ptr('pointerdown', x, y); ptr('pointermove', x, y); ptr('pointerup', x, y); }
        else if (a.type === 'var') { const i = L.vars.findIndex(v => v.key === a.key), two = L.vars[i].vals.length === 2; ptr('pointerdown', L.panel[0] + 176 - (two ? 24 : a.dir > 0 ? 12 : 36), L.panel[1] + 12 + i * 20 + 10); ptr('pointerup', 0, 0); }
      }
      key('KeyA', !!(mask & 1)); key('KeyD', !!(mask & 2)); key('Space', !!(mask & 4));
      __spiel.frames(n);
    }
    key('KeyA', false); key('KeyD', false); key('Space', false);
    const st = __spiel.state; return { done: st.sim.done, dead: st.sim.dead, beetle: st.sim.beetle, level: st.level, phase: st.phase, win: st.win };
  };
});
let bad = 0;
await page.click('#t-play'); // vom Startbildschirm aus, danach schaltet das Spiel selbst weiter
for (const lv of LEVELS) for (let i = 0; i < phasesOf(lv).length; i++) {
  const id = lv.phases ? `${lv.id}/${i + 1}` : lv.id, plan = (kind === 'käfer' && plans[id]['käfer']) || plans[id].ziel;
  const r = await page.evaluate(p => playPlan(p), plan);
  const ok = r.done && r.level === lv.index && r.phase === i && (kind !== 'käfer' || r.beetle || !plans[id]['käfer']);
  if (!ok) { bad++; console.log('!!', id, JSON.stringify(r)); await page.evaluate(([a, b]) => { __spiel.start(a); if (b) __spiel.phase(b); }, [lv.index, i]); await page.evaluate(() => { }); }
  // Siegesnachricht abwarten, das Spiel lädt das nächste Level
  await page.evaluate(ok => { if (ok) { const a = __spiel.state.level + '/' + __spiel.state.phase; let n = 0; while (__spiel.state.mode === 'play' && __spiel.state.level + '/' + __spiel.state.phase === a && n++ < 200) __spiel.frames(1); } }, ok);
  if (!ok) await page.evaluate(([a, b]) => { b >= 0 ? (__spiel.start(a), __spiel.phase(b)) : __spiel.start(a); }, i + 1 < phasesOf(lv).length ? [lv.index, i + 1] : [Math.min(29, lv.index + 1), 0]);
}
const end = await page.evaluate(() => { const s = __spiel.state; return { mode: s.mode, geschafft: s.data.levels.filter(l => l.done).length, kaefer: s.data.levels.filter(l => l.beetle).length, abstuerze: s.crashes }; });
console.log(kind, JSON.stringify(end), 'Fehler im Browser:', errors.length, errors.slice(0, 3));
if (bad || errors.length || end.mode !== 'ending' || end.geschafft !== 30 || (kind === 'käfer' && end.kaefer !== 30)) { process.exitCode = 1; console.log('NICHT bestanden'); } else console.log('Alle 30 Level im Browser durchgespielt');
await browser.close(); srv.close();
