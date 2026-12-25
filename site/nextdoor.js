// Next door. Two windows of this page open side by side know about each other (BroadcastChannel: it never leaves this browser). A knock on one arrives in the
// other from where it was made, as late as the way is long, and is answered there; and a small school swims round through both, out of one window and into the next.
// Everything is placed in screen coordinates and by the clock on the wall, so both windows draw the same fish without having to agree on anything else
const N = 36;
export function nextDoor({ alive, tiles, onMeet, onKnock, onType }) {
  if (typeof BroadcastChannel === 'undefined') return null;
  let ch = null; const me = Math.random().toString(36).slice(2, 10), peers = new Map(); let cv = null, c = null, k = 0, sent = '', sentAt = 0, met = false;
  const rect = () => { const side = Math.max(0, (outerWidth - innerWidth) / 2); return [Math.round(screenX + side), Math.round(screenY + Math.max(0, outerHeight - innerHeight - side)), innerWidth, innerHeight]; };
  const say = m => { try { ch?.postMessage({ id: me, ...m }); } catch (e) { /* closed */ } };
  const gone = () => say({ t: 'gone' });
  const hear = ({ data: m }) => {
    if (!m || m.id === me) return;
    if (m.t === 'gone') { peers.delete(m.id); return; }
    if (m.t === 'here' && Array.isArray(m.r)) { const p = peers.get(m.id); peers.set(m.id, { r: m.r, at: performance.now() }); if (!p) { sentAt = 0; met = true; } return; }
    if (!alive()) return;
    const [X, Y] = rect();
    if (m.t === 'knock' && Array.isArray(m.beats)) onKnock(m.x - X, m.y - Y, m.beats.slice(0, 8).map(Number), !!m.reply);
    if (m.t === 'type') onType(m.s === null ? null : String(m.s).slice(0, 16));
  };
  // Shut while the page is put away, or some browsers will not keep it ready for the back button
  const open = () => { if (!ch) { ch = new BroadcastChannel('bts-next'); ch.onmessage = hear; } }; open(); addEventListener('pageshow', open);
  addEventListener('pagehide', () => { gone(); peers.clear(); ch?.close(); ch = null; }); document.addEventListener('visibilitychange', () => { if (document.hidden) gone(); });
  // A closed line through the middles of all the windows, a little outside them
  function path(rs) {
    const M = rs.map(r => [r[0] + r[2] / 2, r[1] + r[3] / 2]), g = [0, 1].map(i => M.reduce((s, p) => s + p[i], 0) / M.length); let P;
    if (M.length === 2) {
      const [a, b] = M, dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, u = [dx / L, dy / L], v = [-u[1], u[0]], out = Math.min(rs[0][2], rs[0][3], rs[1][2], rs[1][3]) * .30, w = Math.min(220, out * 1.25);
      P = [[a, -out, 0], [a, 0, w], [b, 0, w], [b, out, 0], [b, 0, -w], [a, 0, -w]].map(([p, s, q]) => [p[0] + u[0] * s + v[0] * q, p[1] + u[1] * s + v[1] * q]);
    } else P = M.map(p => [p[0] + (p[0] - g[0]) * .15, p[1] + (p[1] - g[1]) * .15]).sort((p, q) => Math.atan2(p[1] - g[1], p[0] - g[0]) - Math.atan2(q[1] - g[1], q[0] - g[0]));
    const n = P.length; let len = 0; for (let i = 0; i < n; i++) len += Math.hypot(P[(i + 1) % n][0] - P[i][0], P[(i + 1) % n][1] - P[i][1]);
    const at = s => { s = (s % 1 + 1) % 1 * n; const i = Math.floor(s), f = s - i, [a, b, d, e] = [-1, 0, 1, 2].map(j => P[(i + j + n) % n]); return [0, 1].map(q => .5 * (2 * b[q] + (d[q] - a[q]) * f + (2 * a[q] - 5 * b[q] + 4 * d[q] - e[q]) * f * f + (3 * b[q] - a[q] - 3 * d[q] + e[q]) * f * f * f)); };
    return { at, len };
  }
  const h = i => { const v = Math.sin(i * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); };
  return {
    get near() { return peers.size > 0; },
    knock(x, y, beats, reply = false) { if (peers.size) { const [X, Y] = rect(); say({ t: 'knock', x: x + X, y: y + Y, beats, reply }); } },
    type(s) { if (peers.size) say({ t: 'type', s }); },
    tick(dt) {
      const on = alive(), now = performance.now(), r = rect(), key = r.join();
      if (on && (key !== sent && now - sentAt > 30 || now - sentAt > 700)) { sent = key; sentAt = now; say({ t: 'here', r }); }
      if (met && on && onMeet()) met = false;
      for (const [id, p] of peers) if (now - p.at > 2600) peers.delete(id);
      k += ((on && peers.size ? 1 : 0) - k) * Math.min(1, dt * 1.6);
      if (k < .01) { if (cv) cv.style.display = 'none'; return; }
      if (!cv) { cv = document.createElement('canvas'); cv.id = 'nextdoor'; cv.setAttribute('aria-hidden', 'true'); document.body.append(cv); c = cv.getContext('2d'); }
      const d = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight; cv.style.display = ''; if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); }
      c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H); if (!peers.size) return;
      const all = [[me, r], ...[...peers].map(([id, p]) => [id, p.r])].sort((a, b) => a[0] < b[0] ? -1 : 1).map(v => v[1]), { at, len } = path(all); if (len < 300) return;
      c.save(); c.beginPath(); c.rect(0, 0, W, H); for (const t of tiles()) c.rect(t[0], t[1], t[2], t[2]); c.clip('evenodd');   // behind the tiles, in front of the sky
      const T = Date.now() / 1000, run = T * 210 / len; c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < N; i++) {
        const lane = (h(i) - .5) * 2, s = run - (i / N * 420 + 60 * h(i + 40)) / len, w = 3.1 + 2 * h(i + 9), p = at(s), q = at(s + 14 / len), a = Math.atan2(q[1] - p[1], q[0] - p[0]), off = lane * 58 + 9 * Math.sin(T * w * .4 + i);
        const x = p[0] - Math.sin(a) * off - r[0], y = p[1] + Math.cos(a) * off - r[1]; if (x < -40 || y < -40 || x > W + 40 || y > H + 40) continue;
        const L = 12 + 12 * h(i + 21), beat = Math.sin(T * 9 * (.8 + .5 * h(i + 3)) + i * 2), glow = .55 + .45 * Math.sin(T * 1.7 + i * 1.3);
        c.save(); c.translate(x, y); c.rotate(a + .10 * beat); c.globalAlpha = k * (.55 + .45 * glow);
        const g = c.createRadialGradient(0, 0, 0, 0, 0, L * 1.7); g.addColorStop(0, 'rgba(255,190,110,.30)'); g.addColorStop(1, 'rgba(255,150,70,0)'); c.fillStyle = g; c.fillRect(-L * 1.7, -L * 1.7, L * 3.4, L * 3.4);
        c.fillStyle = i % 9 === 4 ? '#ff936e' : i % 9 === 6 ? '#71dfb5' : i % 9 === 8 ? '#8cbaff' : '#FFDCA0';
        c.beginPath(); c.moveTo(L, 0); c.quadraticCurveTo(L * .35, -L * .34, -L * .55, -L * .06); c.lineTo(-L * 1.05, -L * .30 + L * .22 * beat); c.lineTo(-L * .86, L * .14 * beat); c.lineTo(-L * 1.05, L * .30 + L * .22 * beat); c.lineTo(-L * .55, L * .06); c.quadraticCurveTo(L * .35, L * .34, L, 0); c.fill(); c.restore();
      }
      c.restore();
    }
  };
}
