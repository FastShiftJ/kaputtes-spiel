// Touch, Layout, Speichern und Notfälle im echten Browser. Bilder landen in dem Ordner, der als Argument kommt.
import { createRequire } from 'node:module';
import http from 'node:http';
import { readFile } from 'node:fs';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const root = new URL('../public', import.meta.url).pathname, out = process.argv[2];
const TYPE = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', woff2: 'font/woff2', png: 'image/png' };
const srv = http.createServer((q, r) => { const p = q.url.split('?')[0].replace(/\/$/, '/index.html'); readFile(root + p, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPE[p.split('.').pop()] || 'text/plain' }); r.end(d); }); });
await new Promise(ok => srv.listen(0, ok));
const url = `http://localhost:${srv.address().port}/#test`, b = await chromium.launch(), errors = [];
let bad = 0; const check = (n, ok, x = '') => { console.log(ok ? 'ok ' : '!! ', n, x); if (!ok) bad++; };
const open = async (o, name) => { const c = await b.newContext(o), p = await c.newPage(); p.on('pageerror', e => errors.push(name + ': ' + e.message)); await p.goto(url); await p.waitForFunction(() => window.__spiel); await p.waitForTimeout(350); return p; };
const shot = (p, n) => out && p.screenshot({ path: `${out}/${n}.png` });
const st = p => p.evaluate(() => { const s = __spiel.state, q = s.sim; return { mode: s.mode, overlay: s.overlay, level: s.level, x: q?.p[0].x, y: q?.p[0].y, menu: q?.menu && { ...q.menu }, slider: q?.slider, vars: q?.vars }; });
const toScreen = (p, x, y) => p.evaluate(([x, y]) => { const q = document.getElementById('game').getBoundingClientRect(); return { x: q.left + x / 480 * q.width, y: q.top + (y + 28) / 300 * q.height }; }, [x, y]);

const jobs = [['iPad', devices['iPad Pro 11 landscape']], ['iPhone', devices['iPhone 13 landscape']], ['iPhone-hoch', devices['iPhone 13']]].map(([n, d]) => async () => {
  const p = await open({ ...d, defaultBrowserType: undefined }, n), cdp = await p.context().newCDPSession(p);
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((q, i) => ({ x: q.x, y: q.y, id: q.id ?? i })) });
  await shot(p, n + '-titel'); await p.tap('#t-levels'); await p.waitForTimeout(150); await shot(p, n + '-level'); await p.tap('#levels [data-do=back]'); await p.tap('#t-play'); await p.waitForTimeout(300);
  const mid = async k => { const q = await p.locator(`.pad[data-k=${k}]`).boundingBox(); return { x: q.x + q.width / 2, y: q.y + q.height / 2, w: q.width, h: q.height }; };
  const r = await mid('r'), j = await mid('j'), a = await st(p);
  await touch('touchStart', [{ ...r, id: 1 }]); await p.waitForTimeout(250); const m = await st(p);
  await touch('touchStart', [{ ...r, id: 1 }, { ...j, id: 2 }]); await p.waitForTimeout(140); const h = await st(p); await shot(p, n + '-spiel'); await touch('touchEnd', []);
  check(n + ': laufen und gleichzeitig springen', m.x > a.x + 10 && h.y < m.y - 8, `x ${a.x.toFixed(0)} → ${m.x.toFixed(0)}, y ${m.y.toFixed(0)} → ${h.y.toFixed(0)}`);
  const sizes = await p.evaluate(() => [...document.querySelectorAll('#tools button:not([hidden]), .pad')].map(e => Math.min(e.offsetWidth, e.offsetHeight))); check(n + ': Knöpfe mindestens 44 px', Math.min(...sizes) >= 44, sizes.join());
  const over = await p.evaluate(() => { const c = document.getElementById('game').getBoundingClientRect(); return c.left >= -1 && c.top >= -1 && c.right <= innerWidth + 1 && c.bottom <= innerHeight + 1; }); check(n + ': Spielfeld ganz sichtbar', over);
  // Pausemenü mit dem Finger ziehen
  await p.evaluate(() => { __spiel.unlockAll(); __spiel.start(6); }); await p.tap('#b-pause'); let s = await st(p), f = await toScreen(p, s.menu.x + 50, s.menu.y + 6), g = await toScreen(p, 188 + 50, 224 + 6);
  await touch('touchStart', [f]); for (let i = 1; i <= 8; i++) { await touch('touchMove', [{ x: f.x + (g.x - f.x) * i / 8, y: f.y + (g.y - f.y) * i / 8 }]); await p.waitForTimeout(16); } await touch('touchEnd', []); await p.waitForTimeout(1100); s = await st(p);
  check(n + ': Pausemenü mit Finger gezogen', Math.abs(s.menu.y - 224) < 3, `y=${s.menu.y.toFixed(0)}`); await shot(p, n + '-menue');
  // Lautstärkeregler
  await p.evaluate(() => __spiel.start(7)); f = await toScreen(p, 192, 30); g = await toScreen(p, 238, 30); await touch('touchStart', [f]); await touch('touchMove', [g]); await touch('touchEnd', []); s = await st(p); check(n + ': Regler mit Finger', Math.abs(s.slider - 0.5) < 0.06, s.slider.toFixed(2));
  // Code ändern
  await p.evaluate(() => __spiel.start(24)); f = await toScreen(p, 152 + 164, 14 + 22); await p.touchscreen.tap(f.x, f.y); s = await st(p); check(n + ': Code mit Finger', s.vars.sprung === 2, s.vars.sprung);
  await p.evaluate(() => { __spiel.start(5); }); await p.tap('#b-pause'); await p.waitForTimeout(100); await shot(p, n + '-pause'); await p.tap('#pause [data-do=options]'); await p.waitForTimeout(100); await shot(p, n + '-optionen');
  const fit = await p.evaluate(() => { const c = document.querySelector('#options .card'); return c.scrollWidth <= c.clientWidth + 1; }); check(n + ': Optionen passen', fit);
  await p.context().close();
});
jobs.push(async () => {
  const p = await open({ viewport: { width: 1280, height: 720 } }, 'PC');
  await p.mouse.click(5, 5); await p.keyboard.press('Enter'); await p.waitForTimeout(100); await p.waitForTimeout(500); let a = await st(p); check('PC: Enter startet', a.mode === 'play');
  await p.keyboard.down('d'); await p.waitForTimeout(300); await p.keyboard.up('d'); const c = await st(p); await p.keyboard.down('ArrowLeft'); await p.waitForTimeout(200); await p.keyboard.up('ArrowLeft'); const d = await st(p); check('PC: D und Pfeil', c.x > a.x + 15 && d.x < c.x);
  await p.keyboard.press('p'); check('PC: P pausiert', (await st(p)).overlay === 'pause'); await p.keyboard.press('Escape'); check('PC: Esc geht zurück', (await st(p)).overlay === null);
  // Maus zieht das Menü
  await p.evaluate(() => __spiel.start(6)); await p.keyboard.press('p'); let s = await st(p), f = await toScreen(p, s.menu.x + 40, s.menu.y + 5), g = await toScreen(p, 170 + 40, 205); await p.mouse.move(f.x, f.y); await p.mouse.down(); await p.mouse.move(g.x, g.y, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(1000); s = await st(p); check('PC: Menü mit Maus', Math.abs(s.menu.x - 170) < 3 && Math.abs(s.menu.y - 200) < 4);
  f = await toScreen(p, s.menu.x + 50, s.menu.y + 46); await p.mouse.click(f.x, f.y); check('PC: „Optionen“ im Spielmenü öffnet die echte Pause', (await st(p)).overlay === 'pause'); await p.keyboard.press('Escape');
  // Tipp nach Fehlversuchen, sofortiger Neustart
  await p.evaluate(() => { __spiel.start(1); __spiel.manual(true); }); const hid = await p.isHidden('#b-tip'); await p.keyboard.down('d');
  const res = await p.evaluate(() => { let n = 0, dead = 0, restart = 0; while (__spiel.state.fails < 3 && n++ < 3000) { __spiel.frames(1); } while (__spiel.state.sim.dead && restart++ < 100) __spiel.frames(1); return { fails: __spiel.state.fails, restart }; }); await p.keyboard.up('d'); await p.evaluate(() => { __spiel.frames(31); });
  check('Tipp-Knopf erscheint nach 3 Fehlversuchen', hid && res.fails >= 3 && await p.isVisible('#b-tip')); check('Neustart unter einer halben Sekunde', res.restart <= 26, res.restart + ' Bilder'); await p.click('#b-tip'); await p.evaluate(() => __spiel.frames(100)); await shot(p, 'PC-tipp'); await p.evaluate(() => __spiel.manual(false));
  // Bildrate
  const fps = await p.evaluate(() => new Promise(ok => { let n = 0; const t = performance.now(); const f = () => { n++; performance.now() - t > 1500 ? ok(n / 1.5) : requestAnimationFrame(f); }; f(); })); check('Bildrate', fps > 45, fps.toFixed(0));
  // Speichern überlebt Neuladen
  await p.evaluate(() => { __spiel.state.data.unlocked = 12; __spiel.start(9); }); await p.reload(); await p.waitForFunction(() => window.__spiel); check('Fortschritt nach Neuladen', await p.evaluate(() => __spiel.state.data.unlocked === 12 && __spiel.state.data.last === 9));
  await p.evaluate(() => { localStorage.setItem('kaputtes-spiel-1', '{"unlocked":"viele","levels":[null,7],"opts":3'); }); await p.reload(); await p.waitForFunction(() => window.__spiel); check('Beschädigter Spielstand wird verkraftet', (await st(p)).mode === 'title');
  // Notfall: Fehler mitten im Spiel
  await p.evaluate(() => { __spiel.start(3); __spiel.state.sim.p = null; }); await p.waitForTimeout(300); check('Unerwarteter Fehler startet Level neu', (await st(p)).x > 0);
  await p.evaluate(() => { __spiel.manual(true); __spiel.ending(); __spiel.frames(150); }); await shot(p, 'PC-ende'); await p.context().close();
});
jobs.push(async () => { // Speicher gesperrt
  const c = await b.newContext(), p = await c.newPage(); p.on('pageerror', e => errors.push('gesperrt: ' + e.message)); await p.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('gesperrt'); } }); window.AudioContext = window.webkitAudioContext = undefined; });
  await p.goto(url); await p.click('#t-play'); await p.waitForTimeout(200); check('Läuft ohne Speicher und ohne Ton', (await st(p)).mode === 'play'); await c.close();
});
await Promise.all(jobs.map(j => j().catch(e => { bad++; console.log('!!', e.message.split('\n')[0]); })));
check('Keine unerwarteten Browserfehler', !errors.length, errors.join(' | '));
await b.close(); srv.close(); process.exitCode = bad ? 1 : 0;
