// Kleine 5x7-Pixelschrift. Jede Zahl ist eine Spalte, Bit 0 ist oben.
const H = {
  ' ': '00 00', '!': '5F', '"': '07 00 07', '#': '14 7F 14 7F 14', '$': '24 2A 7F 2A 12', '%': '23 13 08 64 62', '&': '36 49 56 20 50', "'": '07',
  '(': '1C 22 41', ')': '41 22 1C', '*': '2A 1C 7F 1C 2A', '+': '08 08 3E 08 08', ',': '80 60', '-': '08 08 08 08', '.': '60 60', '/': '20 10 08 04 02',
  0: '3E 51 49 45 3E', 1: '00 42 7F 40 00', 2: '72 49 49 49 46', 3: '21 41 49 4D 33', 4: '18 14 12 7F 10', 5: '27 45 45 45 39', 6: '3C 4A 49 49 31', 7: '41 21 11 09 07', 8: '36 49 49 49 36', 9: '46 49 49 29 1E',
  ':': '36 36', ';': '80 76', '<': '08 14 22 41', '=': '14 14 14 14', '>': '41 22 14 08', '?': '02 01 59 09 06', '@': '3E 41 5D 59 4E',
  A: '7C 12 11 12 7C', B: '7F 49 49 49 36', C: '3E 41 41 41 22', D: '7F 41 41 41 3E', E: '7F 49 49 49 41', F: '7F 09 09 09 01', G: '3E 41 41 51 73', H: '7F 08 08 08 7F', I: '41 7F 41', J: '20 40 41 3F 01', K: '7F 08 14 22 41', L: '7F 40 40 40 40', M: '7F 02 1C 02 7F', N: '7F 04 08 10 7F', O: '3E 41 41 41 3E', P: '7F 09 09 09 06', Q: '3E 41 51 21 5E', R: '7F 09 19 29 46', S: '26 49 49 49 32', T: '01 01 7F 01 01', U: '3F 40 40 40 3F', V: '1F 20 40 20 1F', W: '3F 40 38 40 3F', X: '63 14 08 14 63', Y: '03 04 78 04 03', Z: '61 51 49 45 43',
  '[': '7F 41 41', '\\': '02 04 08 10 20', ']': '41 41 7F', '^': '04 02 01 02 04', _: '40 40 40 40 40', '`': '01 02',
  a: '20 54 54 54 78', b: '7F 44 44 44 38', c: '38 44 44 44 28', d: '38 44 44 44 7F', e: '38 54 54 54 18', f: '08 7E 09 02', g: '18 A4 A4 A4 7C', h: '7F 08 04 04 78', i: '7D', j: '40 80 7D', k: '7F 10 28 44', l: '3F 40', m: '7C 04 78 04 78', n: '7C 08 04 04 78', o: '38 44 44 44 38', p: 'FC 24 24 24 18', q: '18 24 24 24 FC', r: '7C 08 04 04', s: '48 54 54 54 24', t: '04 3F 44 24', u: '3C 40 40 20 7C', v: '1C 20 40 20 1C', w: '3C 40 30 40 3C', x: '44 28 10 28 44', y: '1C A0 A0 A0 7C', z: '44 64 54 4C 44',
  '{': '08 36 41', '|': '7F', '}': '41 36 08', '~': '02 01 02 04 02',
  'ä': '20 55 54 55 78', 'ö': '38 45 44 45 38', 'ü': '3C 41 40 21 7C', 'ß': '7E 01 49 4D 32',
  '„': '80 60 00 80 60', '“': '03 04 00 03 04', '’': '04 03', '…': '40 00 40 00 40', '–': '08 08 08 08 08', '·': '08 08', '×': '22 14 08 14 22', '→': '08 08 2A 1C 08', '←': '08 1C 2A 08 08',
};
const UML = { 'Ä': 'A', 'Ö': 'O', 'Ü': 'U' };
const G = {};
for (const k in H) G[k] = H[k].split(' ').map(h => parseInt(h, 16));
const glyph = ch => G[UML[ch] || ch] || G['?'];

export function textWidth(str, scale = 1) {
  let w = 0;
  for (const ch of str) w += glyph(ch).length + 1;
  return Math.max(0, w - 1) * scale;
}

export function drawText(g, str, x, y, color, scale = 1, wobble = null) {
  g.fillStyle = color;
  x = Math.round(x); y = Math.round(y);
  let i = 0;
  for (const ch of str) {
    const cols = glyph(ch), dy = wobble ? wobble(i) : 0;
    for (let c = 0; c < cols.length; c++) {
      let b = cols[c], r = 0;
      while (b) { // senkrechte Läufe zusammenfassen
        while (!(b & 1)) { b >>= 1; r++; }
        let n = 0;
        while (b & 1) { b >>= 1; n++; }
        g.fillRect(x + c * scale, y + r * scale + dy, scale, n * scale);
        r += n;
      }
    }
    if (UML[ch]) { g.fillRect(x + scale, y - 2 * scale + dy, scale, scale); g.fillRect(x + 3 * scale, y - 2 * scale + dy, scale, scale); }
    x += (cols.length + 1) * scale; i++;
  }
  return x;
}

export function wrap(str, max) {
  const lines = [];
  let cur = '';
  for (const w of str.split(' ')) {
    const t = cur ? cur + ' ' + w : w;
    if (cur && textWidth(t) > max) { lines.push(cur); cur = w; } else cur = t;
  }
  if (cur) lines.push(cur);
  return lines;
}
