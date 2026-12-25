// Hold time still, let go, and a print of that moment is on offer in the corner for a few seconds: tap it to keep it. Made on the spot from the canvas,
// never sent anywhere. Phones get their own share sheet (save to photos, send on), computers a download
export function createKeep(canvas, text, brand) {
  const btn = document.createElement('button'), pic = document.createElement('i'), lbl = document.createElement('span'); btn.type = 'button'; btn.id = 'keep'; btn.hidden = true;
  lbl.textContent = text; btn.append(pic, lbl); document.body.append(btn);
  let file = null, url = '', timer = 0, n = 0;
  const hide = () => { clearTimeout(timer); btn.classList.remove('on'); timer = setTimeout(() => { btn.hidden = true; }, 500); };
  btn.addEventListener('click', async e => {
    e.stopPropagation(); if (!file) return; const f = file; hide();
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (err) { if (err.name === 'AbortError') return; } }
    const a = document.createElement('a'); a.href = url; a.download = f.name; a.click();
  });
  return {
    hide,
    // Call it in the same task as the draw: the picture is gone from the canvas after that
    take() {
      const w = canvas.width, h = canvas.height, out = document.createElement('canvas'), c = out.getContext('2d'); out.width = w; out.height = h; c.drawImage(canvas, 0, 0);
      const s = Math.max(11, Math.round(Math.min(w, h) * .021)), m = Math.round(s * 1.7); c.font = `500 ${s}px ui-monospace, Menlo, "PingFang SC", "Noto Sans CJK SC", monospace`; c.textBaseline = 'alphabetic';
      c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = s * .6; c.fillStyle = '#e8896a'; c.fillText('✻', m, h - m); c.fillStyle = 'rgba(255,255,255,.88)'; c.fillText(brand, m + s * 1.5, h - m);
      const id = ++n;
      out.toBlob(b => {
        if (!b || id !== n) return; if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(b); file = new File([b], `${brand}-${String(id).padStart(2, '0')}.jpg`, { type: 'image/jpeg' });
        pic.style.backgroundImage = `url(${url})`; pic.style.aspectRatio = `${w} / ${h}`; btn.hidden = false; clearTimeout(timer); requestAnimationFrame(() => btn.classList.add('on')); timer = setTimeout(hide, 6500);
      }, 'image/jpeg', .93);
    },
  };
}
