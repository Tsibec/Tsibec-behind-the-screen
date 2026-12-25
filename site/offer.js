// When the device can't keep up with the live version (main.js decides), the three say so themselves and offer the film, which was drawn beforehand.
// Three ways on: the film, the live version all the same, or straight to the nine tiles
import { ink } from './guides.js';
const WORDS = {
  zh: {
    names: ['小克', '鸡屁踢', '哈基米'], title: '这台设备可能会卡',
    start: '这段是现场画的，这台设备可能会卡。', mid: '画到这儿，这台设备有点吃力了。',
    film: '看视频版吧，提前画好的，不卡。', on: '换视频版吧，从这儿接着放。', noFilm: '卡起来，鱼就不像鱼了。',
    other: '换台性能更好的设备打开，还能自己敲。',
    go: '看视频版', live: '还是想试试', grid: '直接看九个入口', size: n => `约 ${n} MB`,
  },
  en: {
    names: ['Claude', 'ChatGPT', 'Gemini'], title: 'This device may stutter',
    start: 'This is drawn live, and this device may stutter.', mid: 'This device is struggling to draw this live.',
    film: 'Take the film. It was drawn beforehand, so no stutter.', on: 'Take the film. It picks up right here.', noFilm: 'A fish that stutters is hardly a fish.',
    other: 'Or open this on a faster device, and do the knocking yourself.',
    go: 'Watch the film', live: 'Try it anyway', grid: 'Straight to the nine tiles', size: n => `about ${n} MB`,
  },
};
export function createOffer(lang, on, heads, talk) {
  const T = WORDS[lang] || WORDS.en, el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; };
  const root = document.documentElement, face = el('canvas'), lines = el('div', { className: 'lines', id: 'offer-lines' }), size = el('small');
  const go = el('button', { type: 'button', className: 'btn go' }, T.go, size), live = el('button', { type: 'button', className: 'btn', textContent: T.live }), grid = el('button', { type: 'button', className: 'btn', textContent: T.grid });
  const card = el('div', { className: 'card' }, face, lines, el('div', { className: 'ways' }, go, live, grid)), box = el('div', { id: 'offer', hidden: true }, card);
  face.setAttribute('aria-hidden', 'true'); box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', T.title); box.setAttribute('aria-describedby', lines.id);
  document.body.append(box);
  go.addEventListener('click', () => on.film()); live.addEventListener('click', () => on.live()); grid.addEventListener('click', () => on.grid());
  // Nothing behind it hears a knock or a key while it is up
  for (const k of ['pointerdown', 'pointerup', 'pointermove', 'click', 'keyup']) box.addEventListener(k, e => e.stopPropagation());
  box.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.key === 'Escape') { on.grid(); return; }
    if (e.key !== 'Tab') return;
    const all = [go, live, grid].filter(b => !b.hidden), i = all.indexOf(document.activeElement);
    e.preventDefault(); all[(i + (e.shiftKey ? all.length - 1 : 1)) % all.length].focus();
  });
  let tick = 0, since = 0, own = false;
  // Each speaks in turn as their line comes up
  const beat = () => {
    const s = performance.now() - since, who = s < 700 ? 0 : s < 1400 ? 1 : s < 2100 ? 2 : -1;
    [...lines.children].forEach((p, i) => p.classList.toggle('on', s >= i * 700));
    talk(who);
    if (!own) return;
    const r = Math.min(devicePixelRatio || 1, 2), w = face.clientWidth, h = face.clientHeight, c = face.getContext('2d');
    if (face.width !== Math.round(w * r) || face.height !== Math.round(h * r)) { face.width = Math.round(w * r); face.height = Math.round(h * r); }
    c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, w, h); heads(c, w, h, who);
  };
  const api = {
    get open() { return !box.hidden; },
    // where: 'start' = on the terminal, whose own three do the talking; 'intro' = over the stopped picture; 'steady' = over the grid
    show(where, film, top) {
      const fill = () => {
        go.hidden = !film.ready; live.classList.toggle('go', !film.ready); size.textContent = film.size ? T.size(Math.round(film.size / 1e6)) : ''; size.hidden = !film.size;
        const say = [where === 'intro' ? T.mid : T.start, !film.ready ? T.noFilm : where === 'intro' ? T.on : T.film, T.other];
        lines.replaceChildren(...say.map((s, i) => { const b = el('b', { textContent: T.names[i] }); b.style.color = ink[i]; return el('p', {}, b, el('span', { textContent: s })); }));
      };
      own = where !== 'start'; box.className = own ? 'over' : ''; face.hidden = !own;
      fill(); box.hidden = false; root.classList.add('offering'); api.place(top);
      since = performance.now(); clearInterval(tick); tick = setInterval(beat, 60); beat();
      (go.hidden ? live : go).focus({ preventScroll: true });
      // Still asking the film's server: the button joins as soon as it answers
      if (!film.ready) film.found.then(() => { if (film.ready && api.open) { fill(); beat(); go.focus({ preventScroll: true }); } });
    },
    place(top) { card.style.top = own ? '' : (top || 0) + 'px'; },
    hide() { if (box.hidden) return; box.hidden = true; root.classList.remove('offering'); clearInterval(tick); talk(-1); },
  };
  return api;
}
