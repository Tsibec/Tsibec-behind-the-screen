// Two more places that are behind the screen. The tab you left open: the three knock from it, and look out of its icon. And the developer console,
// which really is the back of this page: they stand there too, and knock() is a function
import { sprites, ink } from './guides.js';

function faces() {
  const eyes = [[2, 3, 10], [3, 4, 9], [3, 4, 9]];
  return sprites.map((rows, v) => {
    const c = document.createElement('canvas'), n = 4; c.width = c.height = 16 * n; const g = c.getContext('2d'); if (!g) return null;
    g.fillStyle = '#0b1113'; g.beginPath(); g.roundRect(0, 0, 16 * n, 16 * n, 3 * n); g.fill(); g.fillStyle = ink[v];
    rows.forEach((row, y) => { for (let x = 0; x < 14; x++) { const eye = (y === eyes[v][0] || y === eyes[v][0] + 1) && (x === eyes[v][1] || x === eyes[v][2]); if (row[x] === '#' && !eye) g.fillRect((x + 1) * n, (y + 3.5) * n, n, n); } });
    return c.toDataURL();
  });
}
// text: { away: [...], home } ; back(seconds): the visitor has come back
export function tabKnock(text, still, back) {
  let timer = 0, t0 = 0, title = '', icons = null, own = null;
  const links = () => [...document.querySelectorAll('link[rel="icon"]')];
  const wear = url => { if (!own) own = links().map(l => l.getAttribute('href')); links().forEach(l => { l.setAttribute('href', url); }); };
  const bare = () => { if (own) links().forEach((l, i) => { l.setAttribute('href', own[i]); }); own = null; };
  const stop = () => { clearTimeout(timer); if (title) document.title = title; title = ''; bare(); };
  addEventListener('pagehide', stop);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) { const s = (performance.now() - t0) / 1000, was = !!title; stop(); if (was) back(s); return; }
    clearTimeout(timer); t0 = performance.now(); let n = -1;
    // A few seconds in, once: a knock, two knocks, a question. Then it only waits there
    const step = () => {
      if (!document.hidden) return;
      if (n < 0) { title = document.title; icons = icons || faces(); }
      n++; const line = text.away[Math.min(n, text.away.length - 1)]; document.title = line; if (!still && icons[n % 3]) wear(icons[Math.min(n, 5) % 3]);
      if (n < text.away.length - 1) timer = setTimeout(step, 1300);
    };
    timer = setTimeout(step, 5000);
  });
}
// hear(n): knock n times on whatever is on the screen now; true if anything was there to knock on
export function consoleKnock(text, hear) {
  if (!window.console?.log) return;
  const css = c => `color:${c};font:700 11px/1 ui-monospace,Menlo,Consolas,monospace`, plain = 'color:inherit;font:13px/1.7 system-ui,sans-serif';
  const eyes = [[2, 3, 10], [3, 4, 9], [3, 4, 9]], args = []; let art = '';
  for (let y = 0; y < 9; y++) {
    art += '\n';
    sprites.forEach((rows, v) => { art += '%c'; args.push(css(ink[v])); for (let x = 0; x < 14; x++) { const eye = (y === eyes[v][0] || y === eyes[v][0] + 1) && (x === eyes[v][1] || x === eyes[v][2]); art += rows[y][x] === '#' && !eye ? '█' : ' '; } art += '    '; });
  }
  console.log(art + '\n%c\n' + text.hello, ...args, plain);
  let said = 0;
  const say = (i, line) => console.log(`%c${text.names[i]}%c  ${line}`, `color:${ink[i]};font:700 13px/1.7 system-ui,sans-serif`, plain);
  window.knock = (n = 1) => {
    n = Math.max(1, Math.min(8, Math.round(+n) || 1));
    if (!hear(n)) return text.busy;
    const i = said % 3, line = text.replies[said++ % text.replies.length]; setTimeout(() => say(i, line), 700 + n * 260);
    return text.knock.repeat(n);
  };
}
