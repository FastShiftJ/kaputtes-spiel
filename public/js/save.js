// Speichert den Fortschritt im Browser. Ist das nicht erlaubt, läuft das Spiel ohne Speicher weiter.
const KEY = 'kaputtes-spiel-1', N = 30;
const num = (v, lo, hi, d) => typeof v === 'number' && isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d;

function clean(d) {
  if (!d || typeof d !== 'object') d = {};
  const o = d.opts && typeof d.opts === 'object' ? d.opts : {}, L = Array.isArray(d.levels) ? d.levels : [];
  let calm = false;
  try { calm = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { /* egal */ }
  return {
    unlocked: Math.floor(num(d.unlocked, 0, N - 1, 0)), last: Math.floor(num(d.last, 0, N - 1, 0)), ended: d.ended === true,
    levels: Array.from({ length: N }, (_, i) => { const q = L[i] || {}; return { tries: Math.floor(num(q.tries, 0, 1e6, 0)), done: q.done === true, beetle: q.beetle === true }; }),
    opts: { music: num(o.music, 0, 1, 0.6), sfx: num(o.sfx, 0, 1, 0.8), mute: o.mute === true, calm: typeof o.calm === 'boolean' ? o.calm : calm },
  };
}
let raw = null;
try { raw = JSON.parse(localStorage.getItem(KEY)); } catch { /* leer oder beschädigt */ }
export let data = clean(raw);
export function save() { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* ohne Speicher weiter */ } }
export function reset() { data = clean({ opts: data.opts }); save(); }
