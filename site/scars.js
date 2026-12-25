// The screen remembers. Wherever it was first knocked on earlier visits it has been mended, the old way: the cracks filled with gold and left to show.
// Only the places are kept, in this browser, as fractions of the screen; the last three
const KEY = 'bts-scars';
let list = [], sheet = null, key = '', nodes = [];
const read = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(v) ? v.filter(s => Array.isArray(s) && s.length === 3 && s.every(Number.isFinite)).slice(-3) : []; } catch (e) { return []; } };
export const scarred = () => list.length > 0;
export function recall() { list = read(); key = ''; return list.length > 0; }
export function mark(x, y) { try { localStorage.setItem(KEY, JSON.stringify([...read(), [+x.toFixed(4), +y.toFixed(4), Math.random() * 1e6 | 0]].slice(-3))); } catch (e) { /* storage blocked: nothing is remembered */ } }

const rand = s => () => { s = s * 1664525 + 1013904223 >>> 0; return (s >>> 8) / 16777216; };
// One break as a set of lines running out from the knock, some of them forking, with bits of ring between them. w: how thick the seam is there
function crackLines(W, H, [fx, fy, seed], old) {
  const r = rand(seed + 7), P = [fx * W, fy * H], n = 6 + r() * 3 | 0, S = Math.min(W, H), out = [], spokes = []; let a = r() * 6.28;
  const run = (x, y, dir, len, w) => {
    const pts = [[x, y, w]]; let d = dir, gone = 0;
    while (gone < len) { const step = S * (.022 + .05 * r()); d += (r() - .5) * .62; d += (dir - d) * .35; x += Math.cos(d) * step; y += Math.sin(d) * step; gone += step; pts.push([x, y, w * (1 - .75 * gone / len)]);
      if (w > 1.1 && r() < .16) run(x, y, d + (r() < .5 ? -1 : 1) * (.45 + .5 * r()), (len - gone) * (.3 + .4 * r()), w * .62); }
    out.push(pts); return pts;
  };
  for (let i = 0; i < n; i++) { a += 6.283 / n * (.6 + .8 * r()); spokes.push(run(P[0], P[1], a, S * (i % 3 ? .16 + .24 * r() : .5 + .4 * r()) * old, 1.5 + .9 * r())); }
  for (let i = 0; i < n; i++) { const A = spokes[i], B = spokes[(i + 1) % n], k = 1 + r() * 2 | 0; if (r() < .7 && A[k] && B[k]) out.push([[A[k][0], A[k][1], 1], [(A[k][0] + B[k][0]) / 2 + (r() - .5) * 14, (A[k][1] + B[k][1]) / 2 + (r() - .5) * 14, .8], [B[k][0], B[k][1], 1]]); }
  return out;
}
export function mend(c, W, H, dpr, now) {
  if (!list.length) return;
  const k = [W, H, dpr, list.length].join();
  if (k !== key) {
    key = k; sheet = document.createElement('canvas'); sheet.width = Math.round(W * dpr); sheet.height = Math.round(H * dpr); const x = sheet.getContext('2d'); x.scale(dpr, dpr); x.lineCap = x.lineJoin = 'round'; nodes = [];
    list.forEach((s, i) => {
      const lines = crackLines(W, H, s, .7 + .3 * (i + 1) / list.length);
      const pass = (wide, style, dx = 0, dy = 0) => { x.strokeStyle = style; for (const L of lines) for (let j = 1; j < L.length; j++) { x.lineWidth = Math.max(.5, L[j][2] * wide); x.beginPath(); x.moveTo(L[j - 1][0] + dx, L[j - 1][1] + dy); x.lineTo(L[j][0] + dx, L[j][1] + dy); x.stroke(); } };
      const g = x.createLinearGradient(s[0] * W - W * .3, s[1] * H - H * .3, s[0] * W + W * .3, s[1] * H + H * .3); [['#8A5A22', 0], ['#D9A24E', .3], ['#F3CE83', .48], ['#B97C34', .62], ['#E2B060', .85], ['#8A5A22', 1]].forEach(([v, o]) => g.addColorStop(o, v));
      // The seam stands a hair proud of the glass: a soft shadow under it, the gold, and light along its upper edge
      pass(2.9, 'rgba(0,0,0,.42)', .5, 1.1); pass(6, 'rgba(230,160,70,.08)'); pass(1.45, g); pass(.42, 'rgba(255,240,205,.85)', -.3, -.45);
      for (const L of lines) for (let j = 1; j < L.length; j += 2) if (L[j][2] > .7) nodes.push([L[j][0], L[j][1], nodes.length * 1.93 % 6.28]);
    });
  }
  c.drawImage(sheet, 0, 0, W, H);
  // Here and there the gold catches the light
  for (const [x, y, p] of nodes) { const s = Math.sin(now * .0011 + p * 3.1) ** 40; if (s < .06) continue; const R = 7 * s, g = c.createRadialGradient(x, y, 0, x, y, R); g.addColorStop(0, `rgba(255,244,214,${.95 * s})`); g.addColorStop(.25, `rgba(255,206,120,${.45 * s})`); g.addColorStop(1, 'rgba(255,190,90,0)'); c.fillStyle = g; c.fillRect(x - R, y - R, 2 * R, 2 * R); }
}
