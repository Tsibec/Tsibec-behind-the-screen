// Optional, separately hosted film. The interactive route never downloads
// a frame. Choose the composition once so rotation won't restart playback.
export function watchFilm(lang, labels, begin, finish) {
  const button=document.querySelector('#watch');
  const panel=document.querySelector('#cinema');
  const player=panel.querySelector('video');
  const status=panel.querySelector('p');
  const back=panel.querySelector('button');
  const source=()=> 'film/'+lang+'-'+(innerWidth>innerHeight?'landscape':'portrait')+'.mp4';
  button.textContent=labels.watch;
  back.textContent=labels.back;
  player.setAttribute('aria-label',labels.title);
  let ready=location.protocol==='file:', entry=false;
  function show(on) {
    entry=on;
    button.hidden=!ready || !entry;
  }
  if(!ready) fetch(source(),{method:'HEAD'}).then(r=>{
    ready=r.ok && /^video\//.test(r.headers.get('Content-Type')||'');
    show(entry);
  }).catch(()=>{});
  function close(ended,skip=false) {
    if(panel.hidden)return;
    panel.hidden=true;
    player.pause();
    player.removeAttribute('src');
    player.load();
    finish(ended,skip);
  }
  button.addEventListener('click',()=>{
    if(!entry)return;
    begin();
    show(false);
    panel.hidden=false;
    status.textContent=labels.loading;
    player.src=source();
    player.play().catch(e=>{
      if(e.name!=='AbortError') status.textContent=labels.unavailable;
    });
    back.focus();
  });
  player.addEventListener('playing',()=>{ status.textContent=''; });
  player.addEventListener('waiting',()=>{ status.textContent=labels.loading; });
  player.addEventListener('error',()=>{ status.textContent=labels.unavailable; });
  player.addEventListener('ended',()=>close(true));
  back.addEventListener('click',()=>close(false));
  return {show,close};
}
