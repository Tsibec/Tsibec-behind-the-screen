// The rendered film, for devices that can't draw the live version smoothly and for anyone who would rather just watch.
// The files are too big for the site itself (a static asset may be 25 MB at most) and for its repository, so they live elsewhere. This is the one place that
// says where: BASE + zh-portrait.mp4, zh-landscape.mp4, en-portrait.mp4, en-landscape.mp4. New films go in a new folder (v2/), so no cache serves the old ones.
// The same host is allowed in _headers (connect-src for the check below, media-src for the video). With no film there, its buttons simply don't show
const BASE = location.protocol === 'file:' ? 'film/' : 'https://film.tsibec.com/v1/';
// Seconds of film before the first knock lands. Played seconds of the live journey (clock.js) to film seconds, with a second of run-up to find one's bearings
const LEAD = 5.3;
export const filmAt = played => Math.max(0, played + LEAD - 1);

export function watchFilm(lang, labels, begin, finish) {
  const button = document.querySelector('#watch'), panel = document.querySelector('#cinema');
  const player = panel.querySelector('video'), status = panel.querySelector('p'), back = panel.querySelector('button');
  // Chosen once, so turning the phone won't start it over
  const source = () => BASE + lang + '-' + (innerWidth > innerHeight ? 'landscape' : 'portrait') + '.mp4';
  button.textContent = labels.watch;
  back.textContent = labels.back;
  player.setAttribute('aria-label', labels.title);
  let entry = false;
  const api = {
    ready: location.protocol === 'file:', size: 0,   // bytes, 0 = not known
    show(on) { entry = on; button.hidden = !api.ready || !entry; },
    // Call it straight from a click: browsers only let a film with sound start then
    play(from = 0, muted = false) {
      begin();
      api.show(false);
      panel.hidden = false;
      status.textContent = labels.loading;
      player.muted = muted;
      player.src = source() + (from > 0 ? '#t=' + from.toFixed(2) : '');
      // The address already asks for the moment; browsers that ignore that are told again
      player.onloadedmetadata = () => { if (from > 0 && Math.abs(player.currentTime - from) > .5) player.currentTime = from; };
      player.play().catch(e => { if (e.name !== 'AbortError' && e.name !== 'NotAllowedError') status.textContent = labels.unavailable; else status.textContent = ''; });
      back.focus();
    },
    close(ended, skip = false) {
      if (panel.hidden) return;
      panel.hidden = true;
      player.pause();
      player.removeAttribute('src');
      player.load();
      finish(ended, skip);
    },
  };
  // Asked under an address of its own (?check): a copy of the film cached for someone who opened it directly may lack the header that lets this page read the answer
  api.found = api.ready ? Promise.resolve() : fetch(source() + '?check', { method: 'HEAD' }).then(r => {
    api.ready = r.ok && /^video\//.test(r.headers.get('Content-Type') || '');
    api.size = +r.headers.get('Content-Length') || 0;
    api.show(entry);
  }).catch(() => {});
  button.addEventListener('click', () => { if (entry) api.play(); });
  player.addEventListener('playing', () => { status.textContent = ''; });
  player.addEventListener('waiting', () => { status.textContent = labels.loading; });
  player.addEventListener('error', () => { if (player.getAttribute('src')) status.textContent = labels.unavailable; });
  player.addEventListener('ended', () => api.close(true));
  back.addEventListener('click', () => api.close(false));
  return api;
}
