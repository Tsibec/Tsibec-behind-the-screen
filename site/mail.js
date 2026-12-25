// A line for somebody else, carried by the fish: it is written into the link itself (after the #, which browsers never send to a server), and whoever opens
// that link sees the school spell it out, then the little screen on the Moon, then everybody. Written on the grid, where the screens behind type along
import { LANG, TEXT } from './content.js';
const WIDE = /[^\u0000-\u024f\u2010-\u2027]/, KEY = '#say=';
const letters = s => (Intl.Segmenter ? [...new Intl.Segmenter().segment(s)].map(x => x.segment) : Array.from(s));
export const room = s => (WIDE.test(s) ? 10 : 16);
export function clean(s) { s = String(s).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, ' ').replace(/\s+/g, ' ').trim(); return letters(s).slice(0, room(s)).join('').trim(); }
export function readMail() { if (!location.hash.startsWith(KEY)) return ''; try { return clean(decodeURIComponent(location.hash.slice(KEY.length).split('&')[0])); } catch (e) { return ''; } }
export const MAIL = readMail();
// …and how they knocked: the gaps between the knocks in hundredths of a second, up to seven of them. As moments, the first at 0
export const readBeats = () => { const m = readMail() && /&k=(\d{1,3}(?:-\d{1,3}){0,6})$/.exec(location.hash); if (!m) return null; let t = 0; return [0, ...m[1].split('-').map(v => (t += Math.min(95, Math.max(9, +v)) / 100))]; };
export const BEATS = readBeats();
export const mailLink = (s, beats) => { const u = new URL(location.href), l = u.searchParams.get('lang'); u.search = l ? '?lang=' + l : ''; u.hash = ''; return u.href.replace(/#$/, '') + KEY + encodeURIComponent(clean(s)) + (beats && beats.length > 1 ? '&k=' + beats.slice(1).map((v, i) => Math.round((v - beats[i]) * 100)).join('-') : ''); };

// Any words as a plate of pixels sixteen high, the way the school needs them: drawn eight times too big, then each cell is on if enough of it is covered
export function plate(text) {
  const L = letters(text), wide = WIDE.test(text), adv = wide ? 16 : 11, H = 16, S = 8, n = L.length, cols = Math.max(72, n * adv + 8), rows = Array.from({ length: H }, () => new Uint8Array(cols));
  const c = document.createElement('canvas'); c.width = adv * S; c.height = H * S; const x = c.getContext('2d', { willReadFrequently: true });
  L.forEach((ch, i) => {
    const w = WIDE.test(ch), px = (w ? 15.6 : wide ? 16 : 16) * S; x.clearRect(0, 0, c.width, c.height); x.fillStyle = '#fff'; x.textBaseline = 'alphabetic'; x.textAlign = 'center';
    x.font = w ? `500 ${px}px "PingFang SC","Microsoft YaHei","Noto Sans CJK SC","Noto Sans SC",sans-serif` : `700 ${px}px ui-monospace,Menlo,Consolas,"DejaVu Sans Mono",monospace`;
    x.fillText(ch, c.width / 2, (w ? 13.6 : 12.6) * S);
    const d = x.getImageData(0, 0, c.width, c.height).data;
    for (let r = 0; r < H; r++) for (let k = 0; k < adv; k++) { let v = 0; for (let b = 0; b < S; b++) for (let a = 0; a < S; a++) { const o = ((r * S + b) * c.width + k * S + a) * 4; v += d[o + 3] * (d[o] * .35 + d[o + 1] * .5 + d[o + 2] * .15); } if (v / (S * S * 255 * 255) > (w ? .36 : .46)) rows[r][i * adv + k] = 1; }
  });
  return { cols, adv, n, rows };
}

// The little desk it is written at. live(text): what is in the box right now, null when it closes; tick(k): the glass was knocked for the k-th time
export function createMail(live, tick = () => {}) {
  const T = TEXT.mail, el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; };
  const open = el('button', { type: 'button', id: 'mail', className: 'btn', textContent: T.open }), box = el('form', { id: 'post', hidden: true });
  const inp = el('input', { type: 'text', autocomplete: 'off', enterKeyHint: 'send', placeholder: T.place }), pre = el('canvas'), send = el('button', { type: 'submit', className: 'btn go' }), see = el('button', { type: 'button', className: 'btn', textContent: T.see }), shut = el('button', { type: 'button', className: 'btn x', textContent: '×' });
  inp.setAttribute('aria-label', T.open); shut.setAttribute('aria-label', T.close); pre.setAttribute('aria-hidden', 'true'); box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', T.open);
  // A strip of glass to knock on: what is knocked here goes along, and is knocked on their glass when they are through. A pause of a second starts it over
  const pad = el('button', { type: 'button', className: 'pad' }), lab = el('span'); let hits = [];
  const strip = () => { lab.textContent = hits.length ? T.beats(hits.length) : T.tap; const all = Math.max(1.2, hits.at(-1) || 0); pad.replaceChildren(lab, ...hits.map(v => { const i = el('i'); i.style.left = 6 + 88 * v / all + '%'; return i; })); };
  let t0 = 0; const hit = () => { const n = performance.now(); if (!hits.length || (n - t0) / 1000 - hits.at(-1) > .95 || hits.length > 7) { hits = []; t0 = n; } hits.push((n - t0) / 1000); strip(); tick(hits.length); };
  pad.addEventListener('pointerdown', e => { if (e.isPrimary && e.button === 0) hit(); }); pad.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); hit(); } }); strip();
  box.append(shut, el('p', { textContent: T.title }), inp, pre, pad, el('div', {}, send, see), el('small', { textContent: T.note })); document.body.append(open, box);
  const share = matchMedia('(pointer: coarse)').matches && !!navigator.share; let busy = false, t = 0; const label = () => { send.textContent = share ? T.share : T.copy; }; label();
  const draw = () => {
    const s = clean(inp.value) || T.place, p = plate(s), k = 6, c = pre.getContext('2d'); pre.width = p.cols * k; pre.height = 16 * k; const faint = !clean(inp.value);
    p.rows.forEach((r, y) => r.forEach((on, x) => { c.fillStyle = on ? (faint ? 'rgba(150,200,215,.35)' : '#CFEFF2') : 'rgba(90,150,170,.14)'; const X = x * k, Y = y * k + (x % 2) * 1.2; c.beginPath(); c.ellipse(X + 3, Y + 2.6, on ? 2.9 : 2.2, on ? 2.1 : .7, 0, 0, 7); c.fill(); }));
    send.disabled = see.disabled = faint; live(clean(inp.value) || null);
  };
  // Cut at what fits, but never in the middle of composing a character
  const fit = () => { const L = letters(inp.value), m = room(inp.value); if (L.length > m) inp.value = L.slice(0, m).join(''); draw(); };
  inp.addEventListener('compositionstart', () => { busy = true; }); inp.addEventListener('compositionend', () => { busy = false; fit(); }); inp.addEventListener('input', () => { if (!busy) fit(); });
  const api = { get open() { return !box.hidden; }, close() { if (box.hidden) return; box.hidden = true; document.documentElement.classList.remove('writing'); inp.blur(); live(null); open.focus({ preventScroll: true }); api.closed?.(); } };
  open.addEventListener('click', () => { box.hidden = false; document.documentElement.classList.add('writing'); inp.focus({ preventScroll: true }); draw(); });
  shut.addEventListener('click', api.close); box.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') api.close(); });
  for (const k of ['pointerdown', 'pointermove', 'pointerup', 'click']) box.addEventListener(k, e => e.stopPropagation());
  box.addEventListener('submit', async e => {
    e.preventDefault(); const s = clean(inp.value); if (!s) return; const url = mailLink(s, hits);
    if (share) { try { await navigator.share({ url }); return; } catch (err) { if (err.name === 'AbortError') return; } }
    let ok = false; try { await navigator.clipboard.writeText(url); ok = true; } catch (err) { const a = el('textarea', { value: url }); box.append(a); a.select(); try { ok = document.execCommand('copy'); } catch (x) { /* shown below */ } a.remove(); }
    send.textContent = ok ? T.copied : T.failed; clearTimeout(t); t = setTimeout(label, 2600); if (!ok) inp.value = url;
  });
  see.addEventListener('click', () => { const s = clean(inp.value); if (!s) return; location.href = mailLink(s, hits); location.reload(); });
  // The same page opened again with other words in the link
  addEventListener('hashchange', () => { if (readMail() !== MAIL || String(readBeats()) !== String(BEATS)) location.reload(); });
  return api;
}
