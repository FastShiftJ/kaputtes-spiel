// Eigene Töne und Musik, komplett im Browser erzeugt. Fällt bei fehlendem Ton still aus.
let ac = null, master, music, sfx, noiseBuf, timer = null;
let opts = { music: 0.6, sfx: 0.8, mute: false }, duck = 1, song = -1, stepNo = 0, nextT = 0, paused = false;

const hz = n => 440 * Math.pow(2, (n - 69) / 12);
// Melodien in Halbtönen über dem Grundton, '.' = Pause. Vier Takte zu je 8 Achteln.
const P = s => s.trim().split(/\s+/).map(x => x === '.' ? null : +x);
const SONGS = [
  { bpm: 132, root: 60, lead: P('12 . 16 19 . 16 12 .  14 . 17 21 . 17 14 .  16 . 19 24 . 19 16 14  12 . 7 . 12 . . .'), bass: P('0 . 0 7 . 0 . 7  5 . 5 12 . 5 . 0  0 . 0 7 . 0 . 7  7 . 7 2 . 7 . .'), wave: 'square', hat: 2 },
  { bpm: 104, root: 58, lead: P('. 7 . 11 14 . 11 .  . 9 . 12 16 . . .  . 7 . 11 14 . 18 16  14 . 11 . 9 . 7 .'), bass: P('0 . . 7 . . 0 .  2 . . 9 . . 2 .  0 . . 7 . . 0 .  7 . . 5 . . 7 .'), wave: 'triangle', hat: 4 },
  { bpm: 126, root: 57, lead: P('12 12 . 15 . 15 14 .  10 10 . 14 . 12 . .  8 8 . 12 . 15 14 12  11 . 11 . 7 7 7 .'), bass: P('0 . 0 . 0 0 . 3  -2 . -2 . -2 -2 . 2  -4 . -4 . -4 -4 . 0  -5 . -5 . -5 . -1 .'), wave: 'square', hat: 2 },
  { bpm: 96, root: 62, lead: P('0 . 7 . 10 . 14 .  12 . . 10 . 7 . .  5 . 9 . 12 . 17 .  15 14 . 10 . . . .'), bass: P('0 . . . 0 . 7 .  -2 . . . -2 . 5 .  -7 . . . -7 . 0 .  -5 . . . -5 . 2 .'), wave: 'triangle', hat: 0 },
  { bpm: 144, root: 52, lead: P('12 . 15 . 19 . 15 12  . 10 . 14 . 17 14 .  12 . 15 . 19 22 24 .  23 . 19 . 17 . 14 .'), bass: P('0 0 12 0 0 12 0 0  -2 -2 10 -2 -2 10 -2 -2  0 0 12 0 0 12 0 3  -1 -1 11 -1 5 5 7 7'), wave: 'square', hat: 1 },
  { bpm: 164, root: 50, lead: P('12 13 12 . 19 . 18 .  12 13 12 . 20 . 19 .  24 . 22 20 . 19 . 18  19 . 13 . 12 . . .'), bass: P('0 0 0 12 0 0 1 0  0 0 0 12 0 0 8 7  5 5 5 17 5 5 6 5  7 7 7 19 1 1 0 0'), wave: 'sawtooth', hat: 1 },
];

export function unlock() {
  try {
    if (!ac) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return;
      ac = new C();
      master = ac.createGain(); music = ac.createGain(); sfx = ac.createGain();
      const comp = ac.createDynamicsCompressor();
      music.connect(master); sfx.connect(master); master.connect(comp); comp.connect(ac.destination);
      noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.4, ac.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      apply();
      timer = setInterval(tick, 60);
    }
    if (ac.state !== 'running') ac.resume().catch(() => {});
  } catch { ac = null; }
}
function apply() {
  if (!ac) return;
  const t = ac.currentTime;
  master.gain.setTargetAtTime(opts.mute ? 0 : 0.8, t, 0.02);
  music.gain.setTargetAtTime(opts.music * 0.34 * duck * (paused ? 0.35 : 1), t, 0.06);
  sfx.gain.setTargetAtTime(opts.sfx * 0.6, t, 0.02);
}
export function setOptions(o) { opts = { ...opts, ...o }; apply(); }
export function setDuck(v) { if (Math.abs(v - duck) > 0.01) { duck = v; apply(); } }
export function setPaused(p) { paused = p; apply(); }
export function suspend(on) { try { if (ac) (on ? ac.suspend() : ac.resume()).catch(() => {}); } catch { /* ohne Ton weiter */ } }
export function play(n) { if (n !== song) { song = n; stepNo = 0; if (ac) nextT = ac.currentTime + 0.08; } }

function note(freq, t, len, type, vol, out, slide) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + len + 0.02);
}
function noise(t, len, vol, freq, out) {
  const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter();
  s.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * 0.1); s.stop(t + len + 0.02);
}
function tick() {
  if (!ac || song < 0 || ac.state !== 'running') return;
  try {
    const S = SONGS[song], dt = 30 / S.bpm;
    if (nextT < ac.currentTime - 0.3) nextT = ac.currentTime + 0.05;
    while (nextT < ac.currentTime + 0.18) {
      const i = stepNo % 32, bar = Math.floor(stepNo / 32), l = S.lead[i], b = S.bass[i];
      // Kleine „Fehler“: Ab Welt 3 stolpert die Melodie manchmal, bleibt aber im Takt.
      const trip = song >= 2 && song < 5 && bar % 2 === 1 && i >= 28;
      if (l !== null && bar % 4 !== 3) { const f = hz(S.root + (trip ? S.lead[28] ?? 0 : l) + (bar % 4 === 2 ? 12 : 0) - 0); note(f, nextT, dt * 0.95, S.wave, S.wave === 'triangle' ? 0.3 : 0.11, music); if (trip) note(f, nextT + dt / 2, dt * 0.4, S.wave, 0.08, music); }
      if (b !== null) note(hz(S.root - 24 + b), nextT, dt * 1.1, 'triangle', 0.42, music);
      if (S.hat && i % S.hat === 0) noise(nextT, 0.04, i % 4 === 2 ? 0.16 : 0.07, 7000, music);
      if (i % 8 === 0) note(110, nextT, 0.12, 'sine', 0.5, music, 42);
      if (i % 8 === 4 && S.hat) noise(nextT, 0.11, 0.2, 1700, music);
      nextT += dt; stepNo++;
    }
  } catch { /* Musik ist nie wichtiger als das Spiel */ }
}

const FX = {
  jump: t => note(300, t, 0.14, 'square', 0.16, sfx, 620),
  land: t => noise(t, 0.05, 0.22, 420, sfx),
  die: t => { note(420, t, 0.12, 'square', 0.22, sfx, 180); note(210, t + 0.09, 0.22, 'sawtooth', 0.18, sfx, 60); noise(t, 0.16, 0.25, 900, sfx); },
  coin: t => { note(988, t, 0.08, 'square', 0.14, sfx); note(1319, t + 0.07, 0.2, 'square', 0.14, sfx); },
  beetle: t => [784, 988, 1175, 1568].forEach((f, i) => note(f, t + i * 0.07, 0.22, 'triangle', 0.3, sfx)),
  win: t => [523, 659, 784, 1047].forEach((f, i) => note(f, t + i * 0.09, 0.24, 'square', 0.15, sfx)),
  flip: t => { note(200, t, 0.2, 'triangle', 0.35, sfx, 800); note(800, t + 0.03, 0.2, 'triangle', 0.15, sfx, 200); },
  open: t => { note(520, t, 0.05, 'square', 0.12, sfx); note(780, t + 0.05, 0.07, 'square', 0.12, sfx); },
  close: t => { note(780, t, 0.05, 'square', 0.12, sfx); note(520, t + 0.05, 0.07, 'square', 0.12, sfx); },
  click: t => note(660, t, 0.04, 'square', 0.12, sfx),
  var: t => { note(440, t, 0.05, 'square', 0.13, sfx); note(880, t + 0.04, 0.06, 'square', 0.13, sfx); },
  deny: t => { note(180, t, 0.09, 'square', 0.16, sfx); note(140, t + 0.09, 0.12, 'square', 0.16, sfx); },
  heart: t => note(500, t, 0.2, 'triangle', 0.22, sfx, 120),
  door: t => { note(160, t, 0.12, 'square', 0.15, sfx, 320); },
  clone: t => { note(400, t, 0.18, 'square', 0.13, sfx, 900); note(400, t + 0.08, 0.18, 'square', 0.13, sfx, 900); },
  throw: t => note(900, t, 0.25, 'triangle', 0.16, sfx, 300),
  splat: t => noise(t, 0.09, 0.3, 300, sfx),
  hit: t => { noise(t, 0.2, 0.4, 700, sfx); [300, 260, 220].forEach((f, i) => note(f, t + i * 0.06, 0.12, 'sawtooth', 0.2, sfx, f / 2)); },
};
export function sound(k) { if (!ac || ac.state !== 'running' || !FX[k]) return; try { FX[k](ac.currentTime + 0.001); } catch { /* egal */ } }
