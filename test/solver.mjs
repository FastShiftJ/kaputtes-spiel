// Sucht mit A* eine Tastenfolge, die ein Level löst. Nutzt die echte Spiellogik.
import { createSim, cloneSim, step, applyUi, clampMenu, T, W, H, MENU_W } from '../public/js/sim.js';

class Heap {
  constructor() { this.k = []; this.v = []; }
  get size() { return this.k.length; }
  push(k, v) { const K = this.k, V = this.v; let i = K.length; K.push(k); V.push(v); while (i) { const p = (i - 1) >> 1; if (K[p] <= k) break; K[i] = K[p]; V[i] = V[p]; i = p; } K[i] = k; V[i] = v; }
  pop() {
    const K = this.k, V = this.v, r = V[0], k = K.pop(), v = V.pop(), n = K.length;
    if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && K[c + 1] < K[c]) c++; if (K[c] >= k) break; K[i] = K[c]; V[i] = V[c]; i = c; } K[i] = k; V[i] = v; }
    return r;
  }
}

// Tastenmasken: 1 links, 2 rechts, 4 Sprung
const MOVES = [2, 1, 0, 6, 5, 4];

export function runFrames(s, mask, n, prevJump) {
  let j = prevJump;
  for (let i = 0; i < n && !s.dead && !s.done; i++) {
    const cur = !!(mask & 4);
    step(s, { l: !!(mask & 1), r: !!(mask & 2), j: cur, jp: cur && !j });
    s.ev.length = 0; j = cur;
  }
}

export function solve(L, { fixed = false, margin = 0, beetle = false, grain = 6, max = 1.5e6, hints = {}, noUi = false } = {}) {
  // Für den Gegenbeweis fallen auch die Pflaster des Endgegners weg: Das macht es nur leichter.
  if (fixed && L.patch) L = { ...L, patch: null };
  const s0 = createSim(L, { fixed, margin });
  const ride = hints.ride, period = L.flick && !fixed ? 2 * L.flick : L.name_ && !fixed ? L.name_.period : L.bar && !fixed ? L.bar.grow + L.bar.hold + 40 : (L.beams || []).some(b => b.on) ? L.beams.find(b => b.on).on + L.beams.find(b => b.on).off : 0;
  const tb = hints.tb || 10, q = hints.q || 5;
  const via = (!fixed && hints.via) || [];
  const key = (s, j, vi) => {
    let k = vi + '~';
    for (const p of s.p) k += `${Math.round(p.x / q)},${Math.round(p.y / q)},${Math.round(p.vx * 1.2)},${Math.round(p.vy / 0.9)},${p.g}${p.coy ? 'g' : ''}${p.wall}${p.jumping ? 'j' : ''}|`;
    k += (j ? 1 : 0) + ',' + (L.score && !fixed ? s.coins : 0) + (s.beetle ? 'B' : '') + (s.cloned ? 'C' : '');
    if (period) k += ',' + Math.floor((s.t % period) / tb);
    if (s.menu) k += `,m${s.menu.open ? 1 : 0}${Math.round(s.menu.x / 8)},${Math.round(s.menu.y / 8)}`;
    if (s.lifts.length) k += ',l' + Math.round(s.lifts[0] / 6);
    for (const v in s.vars) k += ',' + s.vars[v];
    for (const p of s.plats) k += `,p${Math.round(p.y / 6)},${Math.round(p.w / 8)}`;
    for (const h of s.hearts) k += h === 0 ? 'o' : h > 0 ? 'x' + (h >> 3) : 'n' + (-h >> 5);
    if (s.doors[0]) k += 'D';
    if (L.patch) k += ',' + s.patches.map(p => (p.x >> 5) + ':' + (p.wait >> 4) + ':' + (p.y >> 5)).join(';');
    return k;
  };
  const cx = o => o.x + o.w / 2, cy = o => o.y + o.h / 2;
  const h = (s, vi) => {
    let best = 1e9;
    if (vi < via.length) {
      for (const p of s.p) best = Math.min(best, Math.hypot(p.x + 5 - via[vi][0], p.y + 7 - via[vi][1]) / 1.9);
      for (let i = vi + 1; i < via.length; i++) best += Math.hypot(via[i][0] - via[i - 1][0], via[i][1] - via[i - 1][1]) / 1.9;
      const e = via[via.length - 1];
      return best + 200 + Math.hypot(e[0] - cx(L.goal), e[1] - cy(L.goal)) / 1.9 + (beetle && !s.beetle ? 150 : 0);
    }
    const goal = beetle && !s.beetle ? L.beetle : L.goal;
    for (const p of s.p) best = Math.min(best, Math.max(0, Math.abs(p.x + 5 - cx(goal)) - 10) / 1.9 + Math.max(0, Math.abs(p.y + 7 - cy(goal)) - 14) / 6);
    if (beetle && !s.beetle) best += 80 + Math.abs(cx(L.beetle) - cx(L.goal)) / 1.9;
    if (hints.coins) best += 60 * (L.coins.length - popcount(s.coins));
    if (L.clone && !s.cloned && !fixed) best += 60;
    return best;
  };
  const popcount = n => { let c = 0; while (n) { c += n & 1; n >>= 1; } return c; };
  const seen = new Set([key(s0, false, 0)]), heap = new Heap();
  heap.push(h(s0, 0), { s: s0, vi: 0, j: false, g: 0, from: null, mask: 0, n: 0, ui: null });
  let tried = 0;
  const out = [];
  while (heap.size) {
    const node = heap.pop();
    if (node.s.done) {
      for (let k = node; k.from; k = k.from) out.push([k.n, k.mask, k.ui]);
      out.reverse();
      return { ok: true, plan: out, tried, frames: node.s.t };
    }
    if (++tried > max) return { ok: false, tried, limit: true };
    const add = (s, mask, n, ui) => {
      if (s.dead) return;
      if (beetle && s.done && !s.beetle) return;
      let vi = node.vi;
      while (vi < via.length && (!via[vi][2] || s.beetle) && s.p.some(p => Math.abs(p.x + 5 - via[vi][0]) < 20 && Math.abs(p.y + 7 - via[vi][1]) < 20)) vi++;
      const j = !!(mask & 4), k = key(s, j, vi);
      if (!s.done) { if (seen.has(k)) return; seen.add(k); }
      const g = node.g + n;
      heap.push(g + h(s, vi) * (hints.w || 1.6), { s, vi, j, g, from: node, mask, n, ui });
    };
    for (const mask of MOVES) {
      const s = cloneSim(node.s);
      runFrames(s, mask, grain, node.j);
      add(s, mask, s.t - node.s.t, null);
    }
    if (noUi) continue;
    // Eingriffe mit Maus oder Finger: nur im Stehen
    const still = node.s.p.every(p => p.ground) && Math.abs(node.s.p[0].vx) < 0.3;
    const acts = [];
    if (still) {
      if (s0.menu && !fixed) for (const [x, y] of hints.menu || []) acts.push([...(node.s.menu.open ? [] : [{ type: 'menu' }]), { type: 'drag', x, y }]);
      if (L.slider) for (const v of hints.slider || [0, 0.5, 1]) acts.push([{ type: 'slider', v }]);
      for (const v of L.vars || []) for (const dir of [1, -1]) acts.push([{ type: 'var', key: v.key, dir }]);
    }
    for (const ui of acts) {
      const s = cloneSim(node.s);
      for (const a of ui) applyUi(s, a);
      s.ev.length = 0;
      let n = 0;
      const moving = () => (s.menu && (s.menu.x !== s.menu.tx || s.menu.y !== s.menu.ty)) || s.lifts.some((y, i) => Math.abs(y - (L.lifts[i].y0 + (L.lifts[i].y1 - L.lifts[i].y0) * s.slider)) > 0.01);
      const min = L.plats ? 40 : 2;
      while ((n < min || moving()) && n < 200 && !s.dead && !s.done) { runFrames(s, 0, 1, false); n++; }
      add(s, 0, n, ui);
    }
    if (ride && node.s.menu.open) for (const mask of [0, 2, 6]) for (const [dx, dy] of [[18, 0], [0, 18], [0, -18]]) {
      const s = cloneSim(node.s), [x, y] = clampMenu(L, s.menu.tx + dx, s.menu.ty + dy);
      if (x === s.menu.tx && y === s.menu.ty) continue;
      const ui = [{ type: 'drag', x, y }];
      applyUi(s, ui[0]); runFrames(s, mask, grain, node.j); add(s, mask, s.t - node.s.t, ui);
    }
  }
  return { ok: false, tried };
}

// Spielt einen gefundenen Weg Bild für Bild nach.
export function replay(L, plan, opt = {}) {
  const s = createSim(L, opt);
  let j = false;
  for (const [n, mask, ui] of plan) { for (const a of ui || []) applyUi(s, a); runFrames(s, mask, n, j); j = !!(mask & 4); }
  return s;
}
