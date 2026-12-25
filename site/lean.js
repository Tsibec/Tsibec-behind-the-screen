// The phone as a window: turn it in the hand and the view through the glass turns with it, right edge away to see further right, top edge away to see
// further up. However it is held is straight ahead: the rest position follows the hand, so nothing stays leaning. Phones that ask leave first (iOS)
// are left alone, a question in the middle of the film would be worse than no lean
export function lean(cb) {
  const E = window.DeviceOrientationEvent; if (!E || typeof E.requestPermission === 'function' || !matchMedia('(pointer: coarse)').matches) return;
  let X = null, Y, last = 0; const R = Math.PI / 180, unit = v => { const l = Math.hypot(...v) || 1; return v.map(a => a / l); }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  addEventListener('deviceorientation', e => {
    if (e.beta == null || e.gamma == null) return;
    const a = (e.alpha || 0) * R, b = e.beta * R, g = e.gamma * R, ca = Math.cos(a), sa = Math.sin(a), cb_ = Math.cos(b), sb = Math.sin(b), cg = Math.cos(g), sg = Math.sin(g);
    // The phone's own axes in the room (right, top, out of the glass), then turned to how the page is held
    const dx = [ca * cg - sa * sb * sg, cg * sa + ca * sb * sg, -cb_ * sg], dy = [-cb_ * sa, ca * cb_, sb], n = [cg * sa * sb + ca * sg, sa * sg - ca * cg * sb, cb_ * cg];
    const th = (screen.orientation?.angle ?? window.orientation ?? 0) * R, c = Math.cos(th), s = Math.sin(th), x = dx.map((v, i) => v * c - dy[i] * s), y = dx.map((v, i) => v * s + dy[i] * c);
    const now = e.timeStamp, dt = Math.min(.1, (now - last) / 1000); last = now;
    // Rest follows over a few seconds; at once if the phone was turned on its side or put away
    if (!X || dot(X, x) < .6 || dot(Y, y) < .6) { X = x; Y = y; } else { const k = 1 - Math.exp(-dt / 3.5); X = unit(X.map((v, i) => v + (x[i] - v) * k)); Y = unit(Y.map((v, i) => v + (y[i] - v) * k)); }
    const lim = v => Math.max(-1, Math.min(1, v / .24)); cb(lim(dot(X, n)), lim(dot(Y, n)));
  }, { passive: true });
}
