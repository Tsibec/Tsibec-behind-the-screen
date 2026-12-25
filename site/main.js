import { planPassage, passage } from './passage.js';
import { elapsed, storyAt, INSIDE } from './clock.js';
import { you, createInside } from './inside.js';
import { sprites, ink, roster, shallows, wade, tipGlass, behindGlass, courier } from './guides.js';
// "Behind the Screen": the terminal shatters from the tap point, passes through sea, sky, and space, and bursts on the third knock to cast the 3x3 grid.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { T as ST, YS, SUNA, slowmo, createSea, planSea, planCam, setCamTail, sinkAt, cloudAt, hangT, SUNW, pieceAt, ringFlash, fishW, headQ, qSlerp, seaCam, handFrame, buildBubbles, FISH, FISH_CX } from './sea.js';
import { createFlock, createBank } from './flock.js';
import { createHand } from './hand.js';
import { createAsk } from './ask.js';
import { createOthers } from './others.js';
import { SEA_COMMON, LENS } from './sea-glsl.js';
import { CLOUD_BASE, CLOUD_FOG } from './sky-glsl.js';
import { K as SK, SKY_KEYS, createSky, planSky, skyBirdAt, starPt, STAR, breathG } from './sky.js';
import { lean } from './lean.js';
import { createIdler } from './idler.js';
import { tabKnock, consoleKnock } from './backstage.js';
import { feelBack, backAsks, hearDesk, canHear, deaf } from './thump.js';
import { createKeep } from './keep.js';
import { createMail, MAIL, BEATS } from './mail.js';
import { mark, mend, recall } from './scars.js';
import { nextDoor } from './nextdoor.js';
import { greeting } from './almanac.js';
import { U as SPU, createSpace, layoutSpace, riseAt, spaceCam, starFrame, newFrame, sparkPt, igniteTime, tauAt, shadowAng, holeAt, rimPoint, BH, FALL_S } from './space.js';
import { createSound, makeSfx } from './sound.js';
import { RaysPass } from './rays.js';
import { watchFilm, filmAt } from './watch.js';
import { createOffer } from './offer.js';
import { LANG, TEXT, SITES, TITLES, FONTS, IMAGES, POSTERS } from './content.js';
import { createWindows } from './windows.js';
import { POKE_VS, pokes, poke, pokeTick, pokeClear } from './poke.js';
import { SCREEN_FACE, createHalos, createWakes } from './screens.js';

const $ = s => document.querySelector(s);
const qs = new URLSearchParams(location.search);
const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
const HOVER = matchMedia('(hover: hover)').matches;
const DPR = Math.min(window.devicePixelRatio || 1, 2);
// WebGL render scale (drawing-buffer pixels per CSS pixel): always the screen's own. Only ?tier=mid|low lowers it, for tests
let RS = DPR;
const TAU = Math.PI * 2;
const MONO = '"SF Mono", ui-monospace, Menlo, Consolas, "PingFang SC", "Microsoft YaHei", monospace';

const smooth01 = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const clamp01 = x => (x < 0 ? 0 : x > 1 ? 1 : x);
const easeIO = k => (k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
function mulberry32(a) {
  return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const qAxis = (x, y, z, a) => { const s = Math.sin(a / 2); return [x * s, y * s, z * s, Math.cos(a / 2)]; };
const qMul = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
function qRot(q, v) {
  const [x, y, z, w] = q;
  const tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]);
  return [v[0] + w * tx + (y * tz - z * ty), v[1] + w * ty + (z * tx - x * tz), v[2] + w * tz + (x * ty - y * tx)];
}

// ———————————————— Opening terminal (2D canvas, reused directly as shard texture) ————————————————
let W = innerWidth, H = innerHeight;
const termCanvas = $('#term'), tctx = termCanvas.getContext('2d');
let Q = TEXT.ask;
courier.on = !!MAIL;   // somebody's line came with the link: the fish at the start has it in its mouth
let R = MAIL ? TEXT.mail.answer : TEXT.answer, RT = R.join('');
let RE = TEXT.cracked;
const G = '·✢✳✶✻✽✻✶✳✢';
// typed: prompt char count; think: spinner frame (-1 hidden); rt: reply char count; re: follow-up line after first knock
const term = { typed: 0, think: -1, rt: 0, re: 0, hit: 0, hint: false, sndMsg: false, cursor: true, cur: [W / 2, H / 2] };
function sizeTerm() { termCanvas.width = Math.round(W * DPR); termCanvas.height = Math.round(H * DPR); }
function drawTerm() {
  term.now=freezeAt>=0?700:performance.now();
  const c = tctx;
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  const age=Math.max(0,term.now-(term.born??term.now));
  shallows(c,W,H,age,performance.now());
  const gaze=behindGlass(c,W,H,age,term.hit);
  mend(c,W,H,DPR,performance.now());
  const tiny = H < 490, short = H < 680, wide = tiny && H >= 360 && W > 1.5 * H, fs = wide ? 15 : tiny ? 12 : short ? 13 : W < 480 ? 15 : 16;
  const lh = Math.round(fs * (short ? 1.38 : 1.6));
  const colW = Math.min(650, W - 36), x0 = Math.round((W - colW) / 2);
  let y = tiny ? 9 : short ? 42 : Math.round(Math.min(110, H*.09));
  const h = wide ? 60 : tiny ? 52 : short ? 114 : 144;
  const speaker = term.talk >= 0 ? term.talk : term.re ? 0 : term.hint || !term.rt ? -1 : term.rt<=R[0].length ? 0 : term.rt<=R[0].length+R[1].length ? 1 : 2;
  c.textBaseline = 'middle'; c.textAlign = 'left';
  term.unit=Math.max(2,Math.floor(Math.min(colW/65,(h-(tiny?28:74))/9)));
  term.centers = roster(c,x0,y,colW,h,TEXT,speaker,age,term.hit,gaze);
  y += h + (tiny ? 9 : short ? 16 : 32); term.top = y;
  if (term.quiet) return;   // the offer has the floor (offer.js)
  c.font = fs+'px '+MONO;
  const ind = 20, at = (s,X,Y) => c.fillText(s,X,Y+lh/2);
  // The question wraps like the reply: all lines are laid out first, then revealed character by character
  c.fillStyle = '#9DB8D9'; at('>', x0, y);
  let curX = x0 + ind, curY = y, qLeft = term.typed;
  wrapLines(c, [Q], colW - ind).forEach((ln, k) => {
    if (k) y += lh;
    const s = ln.slice(0, Math.max(0, qLeft));
    at(s, x0 + ind, y);
    if (qLeft > 0 || !k) { curX = x0 + ind + c.measureText(s).width; curY = y; }
    qLeft -= ln.length;
  });
  if (term.think >= 0) {
    y += lh + 22; curX = -1;
    c.fillStyle = '#D77757'; at(G[term.think % G.length], x0, y);
    c.fillStyle = '#A39F94'; at(TEXT.think, x0 + ind, y);
  } else if (term.rt > 0) {
    let left = term.rt;
    for (let part=0;part<4;part++) {
      const i=part%3, last=part===3;
      if (last) left=term.re;
      if (left<=0) break;
      y += lh + (tiny?4:short?10:18);
      const start=y;
      c.fillStyle=ink[i]; c.font='bold '+(fs-1)+'px '+MONO;
      const label=TEXT.guides[i];
      at(label,x0,y);
      const tx=x0+Math.ceil(c.measureText(label).width)+13;
      c.fillStyle='#f3f2ed'; c.font=fs+'px '+MONO;
      const lines=wrapLines(c,[last?RE:R[i]],colW-(tx-x0)-10-(i===0&&!last&&W<470?52:0));
      for (let k=0;k<lines.length && left>0;k++) {
        if (k) y+=lh;
        const str=lines[k].slice(0,left);
        at(str,tx,y); curX=tx+c.measureText(str).width; curY=y;
        left-=lines[k].length;
      }
      if (last) term.reL=[x0,x0+colW,(start+y+lh)/2,y-start+lh];
    }
  }
  if (term.cursor && curX >= 0) { c.fillStyle = '#D77757'; c.fillRect(curX + 4, curY + lh * .2, Math.round(fs * .55), lh * .6); }
  if (term.hint && !tiny) {
    c.fillStyle = '#908C83'; c.font = `13px ${MONO}`; c.textAlign = 'center';
    c.fillText(TEXT.hint[HOVER ? 0 : 1], W / 2, H - 58); c.textAlign = 'left';
    const hw = c.measureText(TEXT.hint[HOVER ? 0 : 1]).width;
    term.hintL = [W / 2 - hw / 2, W / 2 + hw / 2, H - 58, 18];
  }
  // Once sound is on, the big sound button moves to the corner and this line takes its place on the canvas, so tapping it knocks
  if (term.sndMsg && !tiny) {
    c.fillStyle = '#F2F0E8'; c.font = `14px ${MONO}`; c.textAlign = 'center';
    c.fillText(TEXT.sound.leadOn, W / 2, H - 98); c.textAlign = 'left';
  }
  term.cur = curX >= 0 ? [curX + 8, curY + lh / 2] : [W / 2, y + lh / 2];
}
// Wrap by glyph width; lay out the whole paragraph first so characters never jump lines while typing. English wraps by word (trailing space stays on previous line); CJK wraps per character
const CJK = /[\u2E80-\u9FFF\uF900-\uFAFF\uFF00-\uFFEF]/;
function wrapLines(c, paras, maxW) {
  const out = [];
  for (const p of paras) {
    let ln = '';
    for (const tk of p.match(/[^\s\u2E80-\u9FFF\uF900-\uFAFF\uFF00-\uFFEF]+\s*|\s+|[^]/gu) || []) {
      if (ln && c.measureText((ln + tk).trimEnd()).width > maxW) { out.push(ln); ln = ''; }
      ln += tk;
    }
    out.push(ln);
  }
  return out;
}
// Typing cadence: longer pause at sentence ends, brief pause on commas; Latin types faster than CJK
const beat = (ch, stop, comma, base) => /[\u3002.!?\uFF01\uFF1F]/.test(ch) ? stop : /[\uFF0C,;\uFF1B:\uFF1A]/.test(ch) ? comma : CJK.test(ch) ? base : Math.round(base * .6);

// Story timers (typing, the auto-knocks) pause while the page is hidden and pick up where they left off, so a visitor who switches
// away never comes back to knocks that happened without them
const timers = new Map();
let timerId = 0;
function later(fn, ms) {
  const id = ++timerId, o = { fn, left: ms, due: 0, h: 0 };
  timers.set(id, o); if (!document.hidden) arm(id, o);
  return id;
}
function arm(id, o) { o.due = performance.now() + o.left; o.h = setTimeout(() => { timers.delete(id); o.fn(); }, o.left); }
function cancel(id) { const o = timers.get(id); if (o) { clearTimeout(o.h); timers.delete(id); } }
function pauseTimers() { const n = performance.now(); term.paused=n; timers.forEach(o => { if (o.h) { clearTimeout(o.h); o.h = 0; o.left = Math.max(0, o.due - n); } }); }
function resumeTimers() { if(term.paused){term.born+=performance.now()-term.paused;term.paused=0;} timers.forEach((o, id) => { if (!o.h) arm(id, o); }); }
// Use the same pauses in the interactive terminal and the film.
const dialogue = [[.12,.85,Q], [1.17,1.99,R[0]], [2.25,2.79,R[1]], [3.06,3.53,R[2]]];
function lineAt(s,[start,end,line]) {
  return s<start ? 0 : Math.min(line.length,1+Math.floor((s-start)*line.length/(end-start)));
}
function typeFrame(s) {
  term.typed=lineAt(s,dialogue[0]);
  term.think=s>.91 && s<1.17 ? Math.floor((s-.91)*24) : -1;
  term.rt=0;
  for(let i=1;i<dialogue.length;i++)term.rt+=lineAt(s,dialogue[i]);
}
function replyNote(i) {
  if(!ac || !sndOn)return;
  const n=ac.currentTime;
  for(const [ratio,level,tail] of [[.5,.043,.39],[1,.027,.22],[2.76,.007,.08]]) {
    const o=ac.createOscillator(),g=ac.createGain();
    o.frequency.value=[554.37,659.25,880][i]*ratio;
    g.gain.setValueAtTime(0,n);
    g.gain.linearRampToValueAtTime(level,n+.008);
    g.gain.exponentialRampToValueAtTime(.0001,n+tail);
    o.connect(g).connect(fxBus);
    o.start(n);o.stop(n+tail);
  }
}
let typingTimer=0, autoTimer=0;
function stopTyping() { cancel(autoTimer);cancel(typingTimer);term.think=-1; }
function startTyping(fast) {
  sizeTerm();
  term.born=performance.now()-(fast?4000:0);
  Object.assign(term,{re:0,hit:0,hint:fast,cursor:true});
  let next=1;
  const step=()=>{
    const s=fast ? 4 : (performance.now()-term.born)/1000;
    typeFrame(s);
    if(!fast && next<dialogue.length && s>=dialogue[next][0])replyNote(next++-1);
    term.hint=s>=3.94;
    drawTerm();
    if(term.hint)afterTyped();
    else typingTimer=later(step,32);
  };
  step();
}
function afterTyped() {
  if (qs.has('tap')) {
    const [fx, fy] = qs.get('tap').split(',').map(Number);
    setTimeout(() => crack(fx * W, fy * H), 250);
    return;
  }
  autoTimer = later(() => { if (mode === 'start') crack(term.cur[0], term.cur[1]); }, 7000);
}
setInterval(() => { if (mode === 'start' && term.hint) { term.cursor = !term.cursor; drawTerm(); } }, 530);

// ———————————————— Pictures the nine windows draw ————————————————
const imgs = {};
const loadImg = (n, src) => new Promise(r => { const im = new Image(); im.onload = () => { imgs[n] = im; r(); }; im.onerror = () => r(); im.src = src; });
const imgReady = Promise.all(Object.entries(IMAGES).map(([n, src]) => loadImg(n, src)));

// ———————————————— Geometry: fracture, 3x3 grid pieces, resampling ————————————————
function clipHalf(poly, px, py, nx, ny) {
  const out = [], n = poly.length;
  for (let i = 0; i < n; i++) {
    const a = poly[i], b = poly[(i + 1) % n];
    const da = (a[0] - px) * nx + (a[1] - py) * ny, db = (b[0] - px) * nx + (b[1] - py) * ny;
    if (da <= 0) out.push(a);
    if ((da <= 0) !== (db <= 0)) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  }
  return out;
}
function clipScreen(p) {
  p = clipHalf(p, W / 2, 0, 1, 0); if (p.length < 3) return p;
  p = clipHalf(p, -W / 2, 0, -1, 0); if (p.length < 3) return p;
  p = clipHalf(p, 0, H / 2, 0, 1); if (p.length < 3) return p;
  return clipHalf(p, 0, -H / 2, 0, -1);
}
function areaC(p) {
  let a = 0, cx = 0, cy = 0;
  for (let i = 0; i < p.length; i++) {
    const u = p[i], v = p[(i + 1) % p.length], cr = u[0] * v[1] - v[0] * u[1];
    a += cr; cx += (u[0] + v[0]) * cr; cy += (u[1] + v[1]) * cr;
  }
  a *= .5;
  return [a, cx / (6 * a), cy / (6 * a)];
}
// Keep original vertices and subdivide edges to R points; start from bottom-left so source and target shapes align 1-to-1
function resample(poly, cx, cy, R) {
  let pts = poly.map(p => [p[0] - cx, p[1] - cy]);
  pts = pts.filter((p, i) => { const q = pts[(i + 1) % pts.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > .05; });
  while (pts.length > R) {
    let bi = 0, bl = 1e9;
    pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < bl) { bl = l; bi = (i + 1) % pts.length; } });
    pts.splice(bi, 1);
  }
  let bi = 0, bd = 1e9;
  pts.forEach((p, i) => { const d = Math.atan2(p[1], p[0]) + 2.36, dd = Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); if (dd < bd) { bd = dd; bi = i; } });
  pts = pts.slice(bi).concat(pts.slice(0, bi));
  const n = pts.length, extra = R - n;
  const L = pts.map((p, i) => { const q = pts[(i + 1) % n]; return Math.hypot(q[0] - p[0], q[1] - p[1]); });
  const tot = L.reduce((a, b) => a + b, 0);
  const raw = L.map(l => extra * l / tot), m = raw.map(Math.floor);
  let rem = extra - m.reduce((a, b) => a + b, 0);
  raw.map((r, i) => [r - m[i], i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (rem > 0) { m[i]++; rem--; } });
  const out = [];
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % n]; out.push(p);
    for (let k = 1; k <= m[i]; k++) { const t = k / (m[i] + 1); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
  });
  return out;
}
// Cobweb fracture: radial rays plus concentric rings, finer shards nearer the impact point
function fracture(P, rng) {
  const K = 17, base = rng() * TAU, ang = [];
  for (let k = 0; k < K; k++) ang.push(base + (k + (rng() - .5) * .55) * TAU / K);
  const corners = [[-W / 2, -H / 2], [W / 2, -H / 2], [W / 2, H / 2], [-W / 2, H / 2]];
  const maxR = Math.max(...corners.map(c => Math.hypot(c[0] - P[0], c[1] - P[1]))) * 1.06;
  const radii = []; let r = 10 + rng() * 5;
  while (r < maxR) { radii.push(r); r *= 1.3 + rng() * .2; }
  radii.push(r);
  const V = radii.map(R0 => ang.map(a => {
    const jr = R0 * (1 + (rng() - .5) * .26), ja = a + (rng() - .5) * .2 * TAU / K;
    return [P[0] + Math.cos(ja) * jr, P[1] + Math.sin(ja) * jr];
  }));
  const cells = [];
  for (let k = 0; k < K; k++) {
    const k2 = (k + 1) % K;
    cells.push([[P[0], P[1]], V[0][k], V[0][k2]]);
    for (let j = 0; j < V.length - 1; j++) {
      const q = [V[j][k], V[j + 1][k], V[j + 1][k2], V[j][k2]];
      if (j > 1 && rng() < .3) cells.push([q[0], q[1], q[2]], [q[0], q[2], q[3]]); else cells.push(q);
    }
  }
  const out = [];
  for (const c of cells) { const p = clipScreen(c); if (p.length >= 3 && areaC(p)[0] > 8) out.push(p); }
  // The crack's own lines (each spoke as a polyline out from the impact, and the ring radii), for growing the cracks in order
  out.spk = ang.map((a, k) => [[P[0], P[1]], ...V.map(row => row[k])]); out.radii = radii;
  return out;
}
// Split each tile into 9 Voronoi pieces so golden seams glow when reassembled
function tilePieces(T, rng) {
  const sites = [];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) sites.push([T.x0 + (i + .5 + (rng() - .5) * .75) * T.s / 3, T.y0 + (j + .5 + (rng() - .5) * .75) * T.s / 3]);
  return sites.map((p, i) => {
    let poly = [[T.x0, T.y0], [T.x0 + T.s, T.y0], [T.x0 + T.s, T.y0 + T.s], [T.x0, T.y0 + T.s]];
    sites.forEach((q, j) => { if (i !== j && poly.length >= 3) poly = clipHalf(poly, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, q[0] - p[0], q[1] - p[1]); });
    return poly;
  }).filter(p => p.length >= 3);
}
function makeTargets(rng) {
  const out = [];
  tiles.forEach(T => tilePieces(T, rng).forEach(poly => { const [, cx, cy] = areaC(poly); out.push({ tile: T.i, poly, cx, cy }); }));
  return out;
}

// ———————————————— WebGL ————————————————
const BG_FS = `
uniform vec2 uRes; uniform float uDpr; uniform vec2 uStar; uniform float uCast; uniform float uStarR; uniform float uIgnite; uniform float uTime; uniform vec2 uPar; uniform vec2 uSky;
uniform vec3 uHey; uniform float uFar; uniform float uBeat[8], uBeats; uniform vec3 uBack[3]; uniform vec3 uInk[3]; uniform sampler2D uFaces;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), u.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), u.x), u.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++){ s += a * noise(p); p = p * 2.03 + vec2(17.1, 9.2); a *= .5; } return s; }
vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
float spoke(vec2 d, float ang){
  vec2 dir = vec2(cos(ang), sin(ang));
  float u = dot(d, dir), v = dot(d, vec2(-dir.y, dir.x));
  float w = mix(.022, .15, smoothstep(.1, .8, u));
  return exp(-(v * v) / (w * w) * 1.3) * smoothstep(.04, .2, u) * (1. - smoothstep(.84, 1.02, u));
}
// The same sparks that made ✻ in the sky and by the black hole, come to rest: each petal is a drift of gold points, alight in turn
vec3 sparks(vec2 d, float ang, float which, float px){
  vec2 dir = vec2(cos(ang), sin(ang)), q = vec2(dot(d, dir), dot(d, vec2(-dir.y, dir.x))); vec3 sum = vec3(0.);
  if (q.x < .06 || q.x > 1.12 || abs(q.y) > .24) return sum;
  vec2 g = q * 31., c0 = floor(g);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 c = c0 + vec2(float(i), float(j)); float h = hash(c + which * 2.37 + 3.1), h2 = hash(c * 1.7 + which * 5.1 + 11.3), h3 = hash(c * 2.3 + which * 3.7 + 5.9);   // which: the petal, 0 to 7. It used to be drawn from the angle, which cut one petal in two and reshuffled them all as they turned
    vec2 at = (c + vec2(.15 + .7 * h, .15 + .7 * h2)) / 31.;
    float w = mix(.030, .135, smoothstep(.1, .72, at.x)) * (1. - .55 * smoothstep(.82, 1.02, at.x)), in_ = 1. - smoothstep(.72, 1.12, abs(at.y) / w); in_ *= smoothstep(.13, .22, at.x) * (1. - smoothstep(.90, 1.02, at.x));
    if (in_ <= 0. || h3 < .30) continue;
    float size = (.0016 + .0040 * h3 * h3 * h3) + .42 / px, l = length(q - at), fade = max(0., 1. - l * 31.), tw = .55 + .45 * sin(uTime * (.7 + 1.9 * h) + h2 * 40.);
    sum += mix(vec3(1., .40, .13), vec3(1., .80, .46), h) * in_ * tw * (exp(-l * l / (size * size)) * 1.7 + exp(-l / (size * 2.6)) * .20 * fade * fade);
  }
  return sum;
}
void main(){
  vec2 res = uRes / uDpr;
  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uDpr;
  float breathe = 1. + .035 * sin(uTime * 1.6);
  vec2 d = (px - uStar - uPar) / (uStarR * breathe); d.y = -d.y;
  float r = length(d), a = atan(d.y, d.x);
  float rot = uTime * .05, st = 3.14159265 / 4.;
  float k = floor((a - rot) / st + .5);
  float s = spoke(d, rot + k * st) + spoke(d, rot + (k + 1.) * st) + spoke(d, rot + (k - 1.) * st);
  vec2 uv = px / res;
  vec3 col = mix(lin(vec3(.085, .055, .04)), lin(vec3(.02, .016, .015)), smoothstep(.15, 1.05, length((uv - .5) * vec2(res.x / res.y, 1.)) * 1.35));
  vec2 sp = px + uSky;
  float n1 = fbm(sp * .0024 + vec2(uTime * .012, -uTime * .008));
  float n2 = fbm(sp * .0017 + vec2(31.7, 4.2) - uTime * .006);
  col += lin(vec3(.42, .16, .12)) * .07 * smoothstep(.45, .85, n1);
  col += lin(vec3(.16, .13, .36)) * .06 * smoothstep(.5, .9, n2);
  float rays = fbm(vec2(cos(a), sin(a)) * 3.4 + vec2(uTime * .06, -uTime * .045));
  rays = pow(smoothstep(.4, .95, rays), 2.) * exp(-r * 1.05);
  vec3 orange = lin(vec3(.843, .467, .341)), hot = lin(vec3(1., .79, .66));
  float core = exp(-r * r * 150.), halo = exp(-r * 2.4);
  vec3 gold = uCast < .99 ? sparks(d, rot + k * st, mod(k + 8., 8.), uStarR) : vec3(0.);
  vec3 star = orange * s * .20 + hot * s * (1. - smoothstep(0., .5, r)) * .22 + gold * 1.25 + vec3(1., .94, .86) * core * 2.1 + orange * halo * .16 + orange * rays * .38;
  // The first light is still the ring reflected in the molten glass.
  float rim = length(d*vec2(1.,1.33));
  float hotEdge = exp(-abs(rim-.91)*10.)*(.32+.96*n1)*(.45+.53*cos(a+1.4));
  star=mix(star,orange*(hotEdge+halo*.37+rays*.59)+hot*core*(1.+1.65*uCast),uCast);
  float ig = uIgnite;
  col *= mix(.35, 1., clamp(ig, 0., 1.));
  // The burst itself: not a wash of orange but light forcing its way out, a white heart and hard rays with dark between them
  float b = max(ig - 1., 0.); vec2 an = vec2(cos(a), sin(a));
  float beam = pow(smoothstep(.38, .86, .55 * noise(an * 5.3 + uTime * .35) + .45 * noise(an * 15. - uTime * .55)), 1.4);
  star = mix(star, star * (.45 + 1.1 * beam), uCast * .8);
  col += star * ig + b * (orange * exp(-r * .95) * (.08 + 1.75 * beam) + hot * exp(-r * 2.6) * (.30 + 1.5 * beam) + vec3(1., .93, .80) * exp(-r * r * 9.) * 1.9);
  // Someone knocked on the glass between the tiles (uHey: where, seconds since). It rings, and then whoever is behind there comes up to it and knocks back
  if (uHey.z >= 0.) {
    float t = uHey.z, l = length(px - uHey.xy), ring = exp(-abs(l - t * 560.) * mix(.05, .022, uFar)) * exp(-t * mix(2.4, .55, uFar)), an2 = atan(px.y - uHey.y, px.x - uHey.x);
    float star5 = pow(abs(sin(an2 * 2.5 + sin(an2 * 3. + uHey.x) * .7)), 60.) * exp(-l * .055) * exp(-t * 5.) + exp(-l * l * .012) * exp(-t * 7.);
    col += vec3(1., .72, .46) * (ring * .34 + star5 * .9) + gold * ring * 5.;
    for (int i = 0; i < 3; i++) {
      if (uBack[i].z <= 0.) continue;
      float t2 = t - uBack[i].z, last = 0., tap = 0., knock = 0.;
      for (int k = 0; k < 8; k++) { if (float(k) >= uBeats) break; last = uBeat[k]; tap += exp(-abs(t2 - last) * 16.); }
      float near = smoothstep(-.38, -.02, t2) * (1. - smoothstep(last + .8, last + 1.6, t2)); if (near <= 0.) continue;
      vec2 at = px - uBack[i].xy; float u = 5.4 * (.84 + .16 * near) * (1. + .05 * tap), l2 = length(at * vec2(1., 1.2));
      vec2 c = at / u + vec2(7., 4.5), f = abs(fract(c) - .5); float lamp = 0.;
      if (c.x > 0. && c.x < 14. && c.y > 0. && c.y < 9.) lamp = texture2D(uFaces, vec2((float(i) * 14. + floor(c.x) + .5) / 42., 1. - (floor(c.y) + .5) / 9.)).r * (1. - .55 * smoothstep(.36, .5, max(f.x, f.y)));
      for (int k = 0; k < 8; k++) { if (float(k) >= uBeats) break; float q = t2 - uBeat[k]; if (q > 0.) knock += exp(-abs(l2 - 26. - q * 430.) * .07) * exp(-q * 3.4); }
      col = mix(col, col * .55, near * exp(-l2 * l2 * .0003));
      col += uInk[i] * (lamp * near * 1.05 + near * exp(-l2 * .030) * .16 + knock * .55) + gold * knock * 5.;
    }
  }
  gl_FragColor = vec4(col, 1.);
}`;

const SHARD_VS = POKE_VS + `
attribute vec3 aDstL; attribute vec3 aNS; attribute vec3 aND; attribute vec2 aUvS; attribute vec2 aUvD; attribute vec2 aEF; attribute float aId; attribute vec3 aCK; varying vec3 vCK;
uniform highp sampler2D uState; uniform float uSeaOn;
uniform vec3 uGuides;
uniform vec4 uFaces[3];
varying vec3 vN; varying vec3 vW; varying vec2 vUvS; varying vec2 vUvD; varying vec2 vEF; varying vec4 vFx; varying vec2 vHeat; varying float vFish; varying vec2 vPortrait;
varying vec2 vLoc; varying vec3 vAx; varying vec3 vAy; varying float vId;
vec3 qrot(vec4 q, vec3 v){ return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void main(){
  int id = int(aId + .5); vId = aId;
  vec4 s0 = texelFetch(uState, ivec2(id, 0), 0);
  vec4 q = texelFetch(uState, ivec2(id, 1), 0);
  vFx = texelFetch(uState, ivec2(id, 2), 0);
  vec4 s3 = texelFetch(uState, ivec2(id, 3), 0);
  vec4 s4 = texelFetch(uState, ivec2(id, 4), 0);
  // Shard → fish comes alive head first: each vertex folds a little behind the one ahead of it, so the mouth forms, the body bends,
  // and the tail unfolds last. The solid school surface grows inside each folding pane.
  float ud = clamp((1. - aDstL.x / max(s4.w, 1.)) * .5, 0., 1.);
  float mv = smoothstep(0., 1., s0.w * 1.45 - .45 * ud);
  vec3 lp = mix(position, aDstL, mv);
  lp.z = (lp.z + 3.) * mix(1., .4, s0.w) - 3.;
  lp.z += s4.w * .6 * sin(3.14159 * mv) * ud * ud;
  lp *= s3.x;
  vec3 n = mix(aNS, aND, s0.w);
  float L = max(s4.w * s3.x, 1.), xn = lp.x / L, yn = lp.y / L;
  float amp = (.35 * s4.x / (.71 + s4.x)) * pow(clamp((.46 - xn) / 1.5, 0., 1.), 2.), wv = 3.35 * xn - s4.y;
  lp.z += amp * L * sin(wv);
  n.x -= n.z * amp * 3.35 * cos(wv);
  // Fold the two faces onto the spine as the silver flank emerges.
  if (uSeaOn > .5) {
    // The tail keeps its reflection a moment longer than the gill.
    float close = smoothstep(.035,.79,s3.z+.38*(.46-ud)*s3.z);
    lp.y *= 1.-close;
    lp.z = mix(lp.z,-3.*s3.x,close);
    lp.x *= 1.-smoothstep(.53,.86,s3.z);
  }
  vec3 wp = s0.xyz + qrot(q, lp);
  vN = qrot(q, n);
  vW = wp; vUvS = aUvS; vUvD = aUvD; vEF = aEF; vHeat = s3.yz; vFish = s0.w; vCK = aCK;
  vPortrait=vec2(0.);
  if(uSeaOn>.5 && (aId==uGuides.x || aId==uGuides.y || aId==uGuides.z)){
    vec4 box=uFaces[aId==uGuides.x ? 0 : aId==uGuides.y ? 1 : 2];
    vPortrait=aUvD;
    vUvD=box.xy+aUvD*box.zw;
  }
  vLoc = vec2(xn, yn); vAx = qrot(q, vec3(1., 0., 0.)); vAy = qrot(q, vec3(0., 1., 0.));
  if (uSeaOn > .5) { vec4 pc = projectionMatrix * viewMatrix * vec4(s0.xyz, 1.); if (pc.w > 20.) { vec3 j = pokeAt(pc.xy / pc.w, fract(aId*.618034)); wp += (vec3(viewMatrix[0].x, viewMatrix[1].x, viewMatrix[2].x) * j.x / projectionMatrix[0][0] + vec3(viewMatrix[0].y, viewMatrix[1].y, viewMatrix[2].y) * j.y / projectionMatrix[1][1]) * min(pc.w, 2600.); } }
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.);
}`;

const SHARD_FS = SEA_COMMON + CLOUD_BASE + CLOUD_FOG + SCREEN_FACE + `
uniform vec2 uWin; varying float vId; uniform sampler2D uYouT; uniform float uYouK; uniform vec2 uYouAt;
uniform bool uCasting; uniform float uSeams; uniform sampler2D uTerm; uniform sampler2D uAtlas; uniform vec3 uStarW; uniform float uIgnite; uniform float uSeaOn; uniform sampler2D uRefr;
// Edge widths are counted in full-resolution pixels (uPxK = DPR / render scale), so a weak device drawn at lower resolution keeps
// the same hairlines and the same fish/shard detail instead of everything getting thicker
uniform float uPxK;
float pxW(float x){ return fwidth(x) / uPxK; }
// After the first knock the cracks dim where they cross the line asking for a second knock and the hint under it, so both stay
// readable (rects in screen uv: x0, x1, y center, half height)
uniform vec4 uTxtA; uniform vec4 uTxtB; uniform vec2 uCk;
float txtBox(vec4 r){
  if (r.y <= r.x || uCk.x > .42) return 0.;   // only while the cracked pane holds (gone once it bursts at .4 s)
  vec2 uv = gl_FragCoord.xy / uRes;
  float mx = .012, my = r.w * .6;
  return smoothstep(r.x - mx, r.x, uv.x) * (1. - smoothstep(r.y, r.y + mx, uv.x)) * (1. - smoothstep(r.w, r.w + my, abs(uv.y - r.z)));
}
varying vec3 vN; varying vec3 vW; varying vec2 vUvS; varying vec2 vUvD; varying vec2 vEF; varying vec4 vFx; varying vec2 vHeat; varying float vFish; varying vec2 vPortrait; varying vec3 vCK;
varying vec2 vLoc; varying vec3 vAx; varying vec3 vAy;
vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), u.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), u.x), u.y); }
// Dark red → orange → white-hot
vec3 heatCol(float h){
  vec3 a = lin(vec3(.45, .05, .01)) * .9, b = lin(vec3(1., .42, .08)) * 1.35, c = lin(vec3(1., .72, .38)) * 1.8;
  return h < .5 ? mix(a, b, h * 2.) : mix(b, c, h * 2. - 1.);
}
void main(){
  bool sea = uSeaOn > .5;
  if (sea && seaClip(vW)) discard;
  vec3 N = normalize(vN);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(cameraPosition - vW);
  float ndv = clamp(dot(N, V), 0., 1.);
  float F = .04 + .96 * pow(1. - ndv, 5.);
  vec3 R = reflect(-V, N);
  vec3 warm = lin(vec3(1., .66, .45)), cool = lin(vec3(.78, .9, 1.));
  float ig = clamp(uIgnite, 0., 1.3);
  vec3 env, glint, Lc = vec3(0.);
  float rl = 0.;
  bool air = sea && vW.y > uYs;
  if (sea) {
    // Underwater: reflect water color (brighter above, darker below) with a sharp sun specular so the school glints as it turns
    vec3 Ld = air ? uSunA : uSunW;
    Lc = SUNC * (air ? vec3(1.2) : exp(-SIG * max(uYs - vW.y, 0.) / uSunW.y)) * uGlow;
    env = air ? skyCol(R) * .7 : waterCol(vW, R) * 1.7;
    rl = max(dot(R, Ld), 0.);
    glint = Lc * (pow(rl, 90.) * 7. + pow(rl, 10.) * .35);
    // Inside the cloud on the climb there is no open sky or sun to mirror
    if (air) { env *= 1. - .8 * uIn; glint *= 1. - .9 * uIn; }
  } else {
    float g1 = pow(max(dot(R, normalize(vec3(-.4, .72, .56))), 0.), 160.);
    float g2 = pow(max(dot(R, normalize(uStarW - vW)), 0.), 48.) * ig;
    env = cool * .09 * smoothstep(0., .9, R.y) + warm * .32 * ig * smoothstep(.1, .95, -R.z) + lin(vec3(.03, .026, .028));
    glint = g1 * 6. * cool + g2 * 5. * warm;
  }
  vec3 col;
  if (vEF.y < .5) {
    // The dive has no atlas UV on ordinary shards. An anisotropic lookup
    // at a constant UV can return NaN on Mesa, even with zero mix weight.
    // Select the active texture per draw, before either result reaches bloom.
    vec3 base = sea ? texture2D(uTerm, vUvS).rgb : texture2D(uAtlas, vUvD).rgb * .93;
    if (sea && dot(vPortrait,vPortrait)>0. && uCk.x>2.12 && uCk.x<5.2) {
      // Keep stray text from the neighbouring chat line off the pane.
      float w=clamp((uCk.x-2.12)/.50,0.,1.);   // the pane goes dark first, then they light up: two pictures at once only looked like a double exposure
      vec2 mask=1.-smoothstep(vec2(7.1,5.45),vec2(7.85,6.3),abs(vPortrait));
      vec3 own=texture2D(uTerm,vUvD).rgb; own*=smoothstep(.07,.22,max(own.r,max(own.g,own.b)));
      base=(base*(1.-smoothstep(0.,.42,w))+own*(1.27*mask.x*mask.y)*smoothstep(.50,.92,w))*(1.-smoothstep(.2,.68,vFish));
    }
    base *= mix(.22, 1., smoothstep(.12, .96, ndv));
    col = base + env * F + glint;
    if (sea && uCk.x<2.) {
      float turn=smoothstep(.43,.95,uCk.x)*(1.-smoothstep(1.72,2.,uCk.x));
      col=mix(col,base+env*F+glint/(1.+glint*1.73),turn);
    }
    // First knock (uCk.y = 1): each edge lights when its crack reaches it, at its own brightness (squared: the lines are added in
    // linear light, so a plain 0.2 still reads as nearly full on screen) and width
    float cg = mix(1., smoothstep(vCK.x, vCK.x + .035, uCk.x) * vCK.y * vCK.y, uCk.y), cw = mix(1., vCK.z, uCk.y);
    float e = max(vEF.x, 0.) / max(pxW(vEF.x), 1e-5);
    float ec = e / cw, line = 1. - smoothstep(.3, 1.25, ec), glow = exp(-ec * .9) * cg;
    line *= cg;
    // The first crack runs across the dry screen. Once submerged, use
    // the actual bevel reflection below, including during the fold.
    float rk = sea ? smoothstep(.53,.94,uCk.x) : 0.;
    float tx = uCk.y * max(txtBox(uTxtA), txtBox(uTxtB));
    // A dim blue wake runs along the fracture, never across pane faces.
    float pulse=exp(-abs(length(vW.xy-uStrike)-uPass*434.-23.*sin(vW.y*.031))*.045);
    if(sea) col+=vec3(.009,.52,1.13)*pulse*glow*vFx.y*uCk.y*(1.-tx);
    col += (line * 1.52 + glow * .18) * vFx.y * (sea ? vec3(.22,.53,.68) : lin(vec3(1.,.72,.5))) * (1.-rk) * (1.-.96*tx);
    if (!sea) {
      // Full of cracks as it is cast; once it has set, the gold draws back to the frame and leaves the picture clear (uSeams)
      vec2 g = fract(vUvD * 3.), in_ = min(g, 1. - g);
      col += (line * 1.7 + glow * .55) * vFx.z * mix(uSeams, 1., 1. - smoothstep(.010, .030, min(in_.x, in_.y))) * lin(vec3(.93, .6, .34)) * 1.5;
    }
  } else if (vEF.y < 1.5) {
    col = lin(vec3(.04, .045, .055)) + env * (.35 + F) + glint * .8;
  } else {
    col = cool * .07 + env * .7 + F * cool * .35 + glint * .8 + warm * .12 * ig;
  }
  if (sea && !air) {
    // Underwater glass. Fish are cut crystal: a ridge down the spine and ~6 facets along the body, each tilting the normal
    // so refraction and glints break up facet by facet. Shards stay flat panes (the screen they came from)
    float ff = vFish * vFish;
    vec3 Ng = N;
    if (vEF.y < 1.5 && ff > .01) {
      vec2 c = floor(vec2(vLoc.x * 3.2 + vLoc.y * 1.3, vLoc.y * 3.4 - vLoc.x * .9));
      vec2 tl = vec2(hash(c) - .5, hash(c + 17.3) - .5) * .7 + vec2(0., sign(vLoc.y) * .38);
      Ng = normalize(N + (vAx * tl.x + vAy * tl.y) * ff);
    }
    // Recover the normal of each bevel from the interpolated distance
    // to its edge. One edge can catch the window while its neighbour
    // faces the dark seabed, even within a single pane.
    float de = max(pxW(vEF.x),1e-5), e = max(vEF.x,0.)/de;
    vec2 grad = vec2(dFdx(vEF.x),dFdy(vEF.x));
    vec3 inward = dFdx(vW)*grad.x + dFdy(vW)*grad.y;
    inward -= Ng*dot(Ng,inward);
    inward /= max(1e-7,length(inward));
    float chip = texture2D(uNoise,vLoc*.34).a;
    float bevel = vEF.y<1.5 ? 1.-smoothstep(.08,.56+1.22*chip,e) : 0.;
    Ng = normalize(Ng-inward*bevel*(.51+chip));
    vec3 Rg = reflect(-V, Ng);
    float Fg = .04 + .96 * pow(1. - clamp(dot(Ng, V), 0., 1.), 5.), rg = max(dot(Rg, uSunW), 0.);
    // Upward reflections mirror the real surface (Snell's window and its ripples), not just the water glow
    vec3 envg = (Rg.y > .03 ? waterView(vW, Rg) : waterCol(vW, Rg)) * 1.7, glg = Lc * (pow(rg, 140.) * 10. + pow(rg, 14.) * .4);
    vec2 suv = gl_FragCoord.xy / uRes;
    float grazing = 1.-clamp(dot(Ng,V),0.,1.);
    vec2 o = (mat3(viewMatrix)*Ng).xy * (vEF.y>1.5 ? .017 : .007+.024*grazing+.024*ff+.019*bevel);
    // Air-to-glass dispersion is greatly reduced once submerged.
    float dispersion = .004+.016*bevel;
    vec3 tr = vec3(texture2D(uRefr,suv-o*(1.-dispersion)).r,texture2D(uRefr,suv-o).g,texture2D(uRefr,suv-o*(1.+dispersion)).b);
    float rimB = bevel * smoothstep(.06,.95,Rg.y) * (.18+1.35*chip);
    float rimD = vEF.y<1.5 ? .26*smoothstep(.75,1.5,e)*(1.-smoothstep(1.5,4.,e)) : 0.;
    vec3 up = waterCol(vW, vec3(0., 1., 0.));
    vec3 g;
    if (vEF.y > 1.5) {
      // Cut edge of the pane: a flat bright cyan band read as painted plastic. Now a darker green core you see into, a mirror
      // sheen that comes and goes with the angle, and a hairline of light along both rims where it meets the faces
      float u = clamp(vEF.x, 0., 1.), eb = min(u, 1. - u) / max(pxW(u), 1e-4), hl = exp(-eb * .8);
      float streak = .36+.78*texture2D(uNoise, vec2(dot(vLoc,vec2(.52,.73)),u*.19)).g;
      g = tr * vec3(.32,.53,.49)*streak + envg*(.045+.76*Fg) + glg*1.25
        + (up*.51+Lc*.31)*hl*pow(max(Rg.y,0.),3.)*streak;
    }
    else {
      // Smoked glass (shards are the dark screen they came from, fish a lighter smoke) keeps contrast against the water;
      // reflections flash when a face turns to the sun
      float Fr = mix(.006+.994*pow(grazing,5.), .07 + .93*Fg, ff);
      vec3 tint = mix(vec3(.71, .83, .84), vec3(.32, .47, .52), ff);
      // A piece passing right by the lens (radius past ~40 px) once the school has formed (from ~5 s; uCk.x is story time)
      // clears toward lit glass, so it reads as water bending the school behind it instead of a dark slab
      float bigP = smoothstep(40., 110., 1. / max(pxW(vEF.x), 1e-5)) * max(ff, smoothstep(4.9, 5.3, uCk.x)) * .46;
      tint = mix(tint, vec3(.82, .95, 1.), .75 * bigP); rimD *= 1. - .7 * bigP;
      g = tr * tint * (1. - Fr) * (1. - .55 * rimD) + envg * Fr * mix(1.5, 2.1, ff) + glg * mix(1.4, 2., ff) + (up * .65 + Lc * .27) * rimB * (.06 + .94 * max(0., Rg.y));
      if (vEF.y < .5) g += col * mix(.43, .08, ff);
      // A silver caustic runs along the spine as the glass folds.
      float spine = exp(-abs(vLoc.y-.08*sin(vLoc.x*5.))*7.);
      float sweep = exp(-abs(vLoc.x+1.8*vFish-.86)*3.);
      g += (up+Lc)*vFx.y*(rimB*(.38+2.6*rg*rg)
        +smoothstep(.0,.31,vFish)*(.09+1.1*spine)*(.16+1.34*sweep));
      g += bigP * (up * .53 + tr * .22 + envg * .16);
    }
    if (vPortrait.x!=0. && vFish>0.) {
      // The flat silvering opens along the spine before the two
      // surfaces meet. Preserve the last glitter at the trailing edge.
      float seam = smoothstep(.1,.74,vFish);
      g = mix(g, .44*g+.28*tr+.14*envg, seam);
    }
    // The sun only flares when a face or a chipped edge turns into it.
    float bk = uBeamP.w > 0. ? beamIn(vW) : 0.;
    if (bk>0.) {
      vec3 L = uBeamD.xyz;
      float align = max(dot(Rg,L),0.);
      float cau = texture2D(uNoise,vW.xz/123.+uSeaT*vec2(.05,-.042)).b;
      float fl = 12.*pow(align,46.)+1.8*pow(align,7.)+.21*abs(dot(Ng,L));
      float lens = smoothstep(.23,.83,cau+.36*chip);
      g += bk*vec3(1.,.93,.81)*(.45+1.55*lens)*(fl*1.75+rimB*2.7+.25*lens);
    }
    // Light catching the glass as it sinks (whole face flashes; vFx.z is only a seam in the cast)
    // On fish (the new school's first flash at ~5.45 and its turning flash at ~7.2) the flash is a mirror catching the surface light facet by facet: a flat wash of
    // the same colour over the whole body turned the school into pale paper cut-outs
    float fv = mix(.15+.91*pow(max(0.,Rg.y),3.)*(.48+.84*chip), .45 + 1.5 * pow(clamp(Rg.y * .5 + .5, 0., 1.), 5.) * (.6 + .8 * hash(floor(vLoc * vec2(3.2, 3.4)))), ff);
    g += vFx.z * (up * 1.5 + Lc * .9) * (vEF.y < 1.5 ? 1. : .4) * fv;
    // Right after the burst, shards near the screen plane still read as the dark screen with its text; they turn to glass as they sink away
    // Once the pane has burst (uCk.y fades out over .55–.95) the cut edges are glass right away: a matte grey side made the fresh
    // shards read as board
    float dive = smoothstep(.47,1.35,uCk.x);
    g /= 1.+(.41+.78*(1.-chip))*max(0.,max(g.r,max(g.g,g.b))-.63)*(1.-ff);
    col = mix(col, g, 1. - smoothstep(-695., -91., vW.z)*(1.-.46*dive) * (1. - ff) * (vEF.y > 1.5 ? uCk.y : 1.));
  }
  if (sea && !air && vEF.y > .5 && N.y > .1) {
    // The back of a big piece, turned up to the far bright surface, was one even sheet of cyan paper. You see into it now, and what
    // crosses it is the net of light the ripples make, sliding
    float k = (1. - vFish * vFish) * smoothstep(1.7, 2.1, uCk.x) * smoothstep(.1, .5, N.y);
    if (k > 0.) {
      float w1 = texture2D(uNoise, vW.xz / 760. + uSeaT * vec2(.012, .008)).g, w2 = texture2D(uNoise, vW.xz / 640. - uSeaT * vec2(.009, .013)).b, net = pow(clamp(1. - 5. * abs(w1 - w2), 0., 1.), 2.5);
      vec3 in_ = texture2D(uRefr, clamp(gl_FragCoord.xy / uRes - (mat3(viewMatrix) * N).xy * .05, .002, .998)).rgb * vec3(.45, .85, .85);
      col = mix(col, in_ + col / (1. + 1.8 * max(col.g, col.b)) * (.10 + 1.15 * net), k);
    }
  }
  if (sea && vW.y < uYs) {
    // Caustics: animated light web focused by the surface onto upward-facing surfaces
    float c = causticAt(vW);
    col += c * SUNC * exp(-SIG * max(uYs - vW.y, 0.) / uSunW.y) * (.3 + .7 * max(dot(N, uSunW), 0.)) * 1.5 * uGlow;
    if (uCk.x<2.) {
      float peak=max(col.r,max(col.g,col.b));
      col/=1.+smoothstep(.56,1.,uCk.x)*(1.-smoothstep(1.7,2.,uCk.x))*.89*max(0.,peak-.38);
    }
  }
  col = mix(col, lin(vec3(.02, .016, .015)), vFx.w);
  // Heating: melts inward from shard edges (vHeat.y=0); after casting, cools down unevenly across the piece (vHeat.y=1)
  if (vHeat.x > .001) {
    float h = vHeat.x, m;
    if (vEF.y > .5) m = clamp(h * 1.5, 0., 1.);
    else if (vHeat.y > .5) {
      float nz = vnoise(vW.xy * .045) * .65 + vnoise(vW.xy * .13 + 7.) * .35;
      m = clamp(h * 1.7 - .35 + (nz - .5) * .9, 0., 1.);
    } else m = 1. - smoothstep(h * 1.35 - .2, h * 1.35, vEF.x + (vnoise(vW.xy * .07) - .5) * .45);
    vec3 hotC = heatCol(clamp(h * (.6 + .4 * m) * (.72 + .56 * vnoise(vW.xy * .11 + 3.)), 0., 1.));
    if (!sea && vHeat.y > .5 && vEF.y < .5) {
      // Fresh glass: the rim stays white-hot longest and the middle has already gone to clear amber, with the picture coming up through it.
      // A streak of the burst's light runs over each face as it turns
      float wob = vnoise(vW.xy * .06 + 11.) - .5, rimH = 1. - smoothstep(.015, .10 + .55 * h * h, vEF.x + .10 * wob), whole = smoothstep(.80, .97, h);
      float run = dot(R, normalize(vec3(.35, .8, .5))) * 2.6 + wob * .8, streak = exp(-pow(run - 1.9, 2.) * 14.) + .5 * exp(-pow(run - 1.35, 2.) * 60.);
      vec3 amber = lin(vec3(.62, .20, .045)) * (.22 + .55 * vnoise(vW.xy * .035 + vId * 3.)) + col * vec3(1., .62, .36) * .55;
      hotC = mix(amber + lin(vec3(1., .80, .52)) * streak * .95, hotC * 1.12, clamp(max(rimH, whole), 0., 1.));
    }
    col = mix(col, hotC, m);
    if (vHeat.y>.5 && vEF.y<.5 && uCasting) {
      // The pane and the new facets share a view of the last sky.
      // Follow the reflected ray until the hot rim closes on the poster.
      vec2 uv=gl_FragCoord.xy / uRes;
      vec2 path=uv+.153*R.xy+.28*N.xy;
      vec3 previous=texture2D(uTerm,clamp(path,.002,.998)).rgb;
      float angle=1.-smoothstep(.21,.95,ndv);
      float fade=smoothstep(.12,.53,h);
      float surface=1.-smoothstep(.043,.31,vEF.x);
      float silver=fade*(.58+.35*angle)*(1.-.78*surface);
      col=mix(col,previous*previous*1.37+env*F+.18*glint,silver);
    }
  }
  // Flying glass, for the two seconds it hangs in the light: you see through it, bent and split at the edges, and a long bright
  // window slides over each face as it turns. The dark is only in the angle, as with a real pane
  if (sea && !air && uPass > .44 && uPass < 5.2) {
    float k = smoothstep(.44,.74,uPass)*(1.-smoothstep(3.2,5.2,uPass)), por = step(.001,dot(vPortrait,vPortrait));
    vec2 wv = texture2D(uNoise,vLoc*.045+vId*.37).ga-.5, suv = gl_FragCoord.xy/uRes;
    vec3 n2 = normalize(N+(vAx*wv.x+vAy*wv.y)*(vEF.y<.5?.10:.02)), R2 = reflect(-V,n2);
    float ndv2 = clamp(dot(n2,V),0.,1.), fr = .05+.95*pow(1.-ndv2,4.);
    float px2 = max(pxW(vEF.x),1e-5), rim = vEF.y<1.5 ? exp(-max(vEF.x,0.)/px2*.22) : 1.;
    vec2 off = (mat3(viewMatrix)*n2).xy*(.045+.05*rim);
    vec3 thru = vec3(texture2D(uRefr,clamp(suv-off*.90,.002,.998)).r,texture2D(uRefr,clamp(suv-off,.002,.998)).g,texture2D(uRefr,clamp(suv-off*1.12,.002,.998)).b);
    // Two tall windows and the light behind, mirrored
    float w1 = smoothstep(.16,.07,abs(R2.x*.86+R2.y*.32-.34)), w2 = smoothstep(.07,.03,abs(R2.x*.86+R2.y*.32-.62)), sky2 = smoothstep(-.25,.95,R2.y);
    vec3 refl = vec3(.55,.90,1.)*(w1*1.5+w2*1.1)*smoothstep(-.6,.25,R2.y)+vec3(.05,.24,.34)*sky2;
    vec3 body = thru*mix(vec3(.36,.60,.66),vec3(.62,.86,.90),ndv2);
    // Light that has crossed the cut leaves it split into colours
    vec3 spec = .5+.5*cos(6.2832*(dot(vLoc,vec2(.021,.013))+R2.x*1.7+vEF.x*.55+vec3(0.,.33,.67)));
    vec3 cut = vec3(.13,.62,.62)*(.25+.9*pow(fr,.6))+thru*vec3(.5,.95,.88)*.9+vec3(.8,1.,1.)*pow(max(R2.y,0.),6.)*1.2+spec*spec*(.10+1.1*pow(max(dot(-V,normalize(vec3(uStrike,-420.)-vW)),0.),2.))*.55;
    vec3 gl2 = vEF.y>1.5 ? cut : body*(1.-fr)+refl*(.16+1.25*fr)+(vec3(.35,.86,.95)*.7+spec*.55)*rim*(.12+.7*pow(max(dot(R2,normalize(vec3(.2,.7,.5))),0.),3.));
    // What was on the screen stays on the glass a little longer
    if (vEF.y<.5) { vec3 ink = texture2D(uTerm,vUvS).rgb; gl2 += ink*smoothstep(.10,.30,max(ink.r,max(ink.g,ink.b)))*(1.-smoothstep(.9,2.2,uPass)); }
    col = mix(col,gl2,k*(1.-.8*por));
  }
  // Sinking away from the light: it comes through the panes that hang in front of it, thick green near their edges, and the ripples of the surface crawl over them
  if (sea && !air && uPass > 1.1 && uPass < 11.5 && vEF.y < 1.5) {
    float out_ = 1.-smoothstep(3.6,5.2,uPass), k = smoothstep(1.1,2.2,uPass)*(1.-smoothstep(9.,11.5,uPass))*(1.-smoothstep(.05,.4,vFish))*(1.-.75*out_*step(.001,dot(vPortrait,vPortrait)));   // out_: that light goes out; what the surface lets down stays, dim, until the glass is a fish
    vec3 lamp = vec3(uStrike,-420.), toL = normalize(lamp-vW), nn = normalize(N); float mu = max(dot(-V,normalize(lamp-cameraPosition)),0.), behind = (pow(mu,7.)*.55+pow(mu,42.)*1.5)*out_;
    vec2 cq = vLoc*.055+vId*.31; float w1 = texture2D(uNoise,cq*.55+vec2(.021,.013)*uSeaT).r-.5, w2 = texture2D(uNoise,cq*.55-vec2(.016,-.019)*uSeaT+.4).g-.5;
    float c1 = texture2D(uNoise,cq+vec2(w1,w2)*.30+uSeaT*.017).b, c2 = texture2D(uNoise,cq*1.9+vec2(w2,-w1)*.35-uSeaT*.023).g, web = pow(1.-abs(2.*c1-1.),7.)+.6*pow(1.-abs(2.*c2-1.),9.);
    float thick = exp(-max(vEF.x,0.)*1.1), facing = abs(dot(nn,V)), spec_ = pow(max(dot(reflect(-V,nn),toL),0.),18.), lit_ = abs(dot(nn,toL));
    vec3 glass_ = vec3(.012,.135,.26)*behind*(.55+.9*facing)+vec3(.05,.42,.40)*thick*(.10+.75*behind)+vec3(.30,.85,.90)*web*mix(vec3(.10,.17,.20)*(.4+.6*facing),vec3(.06+1.5*behind+.45*lit_*lit_),out_)+vec3(.65,1.,1.)*spec_*.55*out_;
    col = mix(col,col*mix(mix(vec3(1.),vec3(.42,.55,.62),out_),vec3(1.),behind)+glass_,k);
  }
  if(sea && uPass<17.) {
    float age=uPass-.39-.00068*length(vW-vec3(uStrike,0.));
    float flare=exp(-abs(age-.15)*3.);
    float damp=smoothstep(.44,1.04,uPass)*(1.-smoothstep(12.,17.,uPass));
    float portrait=step(.001,dot(vPortrait,vPortrait));
    col*=mix(vec3(1.),vec3(.035,.12,.23)+vec3(.25,.74,.94)*flare,damp*(1.-.88*portrait));
    // The lit opening travels across successive facets. Thin chips
    // transmit a distorted piece of the water beyond the glass.
    if(uPass>.46 && uPass<2.98) {
      float turn=smoothstep(.46,.96,uPass)*(1.-smoothstep(1.82,2.98,uPass));
      vec3 beam=normalize(vec3(uStrike,0.)-vW+vec3(72.,156.,-310.));
      float facing=abs(dot(N,V));
      float arc=max(0.,dot(reflect(-V,N),beam));
      float fine=exp(-max(0.,vEF.x)/max(pxW(vEF.x),.0001)*.79);
      float facet=vEF.y>1.5 ? 1. : fine;
      float fringe=pow(1.-facing,3.);
      vec2 uv=gl_FragCoord.xy/uRes-.041*(mat3(viewMatrix)*N).xy;
      vec3 refracted=texture2D(uRefr,clamp(uv,.002,.998)).rgb;
      float edge=(.049+.74*pow(arc,4.)+.18*fringe)*facet;
      vec3 shine=vec3(.19,.64,.83)*(edge+.48*pow(arc,32.)+.08*fringe);
      col+=turn*(1.-.85*portrait)*(shine+refracted*(.12+.24*facing));
    }
    // The same moving reflection touches the very next pane.
    vec3 offset=vW-uPilot;
    float distance2=dot(offset,offset);
    float wake=smoothstep(6.,8.1,uPass)*(1.-smoothstep(10.4,12.3,uPass));
    float flash=abs(dot(N,offset))*inversesqrt(distance2+1.);
    col+=vec3(.043,.103,.159)*exp(-distance2*.000018)*wake*
      (.077+.91*pow(flash,4.))*(1.-portrait);
    float line=exp(-max(0.,vEF.x)/max(pxW(vEF.x),.00001)*.44);
    col+=vec3(.012,.47,.97)*line*vFx.y*.031*portrait*smoothstep(1.2,2.3,uPass);
  }
  // Still on, down there: each pane shows its own scrap of a screen, leaks light through its cut edges, and hands its colour on to the fish it becomes
  vec3 live = vec3(0.);
  if (sea && uPass > 3. && uPass < 15.6) {
    float id = floor(vId + .5), on = scrOn(id, uPass);
    if (dot(vPortrait, vPortrait) > 0.) {
      // The three are lit from inside: their own pixels glow, dot by dot, and thin out as the pane folds
      vec2 dot_ = abs(fract(vPortrait * 4.) - .5); float mask = 1. - max(smoothstep(6.8, 7.3, abs(vPortrait.x)), smoothstep(5.2, 5.7, abs(vPortrait.y)));
      vec3 lamp = texture2D(uTerm, vUvD).rgb; lamp *= smoothstep(.10, .26, max(lamp.r, max(lamp.g, lamp.b)));
      if (vEF.y < .5) live = lamp * mask * (1.15 + .5 * smoothstep(.42, .12, max(dot_.x, dot_.y))) * smoothstep(3.0, 3.9, uPass) * (1. - smoothstep(.05, .5, vFish)) * (.4 + .6 * ndv);
      live *= uLive * exp(-vec3(.75, .42, .34) * length(cameraPosition - vW) * .00125);
    } else if (on > .003) {
      vec3 tint = scrTint(id); float gone = smoothstep(.12, .72, vFish), px = max(pxW(vUvS.x * uWin.x), pxW(vUvS.y * uWin.y)); if (!(px < 60.)) px = 60.;
      if (vEF.y < .5) live = liveFace(vUvS * uWin, id, uPass, px) * (.30 + .70 * ndv) * (1. - gone) + tint * exp(-max(vEF.x, 0.) / max(pxW(vEF.x), 1e-5) * .5) * .35 * (1. - gone);
      else if (vEF.y < 1.5) live = tint * .07 * (1. - gone);
      else live = tint * (.10 + .55 * exp(-clamp(vEF.x, 0., 1.) * 5.)) * (1. - gone);   // (clamped: on a side seen nearly edge-on the value runs far past its ends, and that sowed white dots along the rim)
      live += tint * gone * (1. - .6 * smoothstep(.9, 1., vFish)) * (exp(-abs(vLoc.y - .02) * 9.) * 1.1 + .12);
      live *= on * uLive * exp(-vec3(1.15, .52, .40) * length(cameraPosition - vW) * .00125);
    }
  }
  // Taking on water: every piece is still a piece of a screen. One after another they stutter, tear into bands, flash once and go out
  if (sea && uPass > 1.35 && uPass < 3.75 && vEF.y < 2.5) {
    float id = floor(vId + .5), h = fract(sin(id * 12.9898 + 4.1) * 43758.5453), die = 1.95 + 1.25 * h * h + .25 * h, left = die - uPass, tick = floor(uPass * 10. + h * 7.);
    float st = fract(sin(tick * 7.13 + id * 3.7) * 9181.37), on = left > 0. ? smoothstep(1.35, 1.75, uPass) * (st > mix(.72, .22, smoothstep(0., .7, left)) ? 1. : .42) : 1.6 * exp(left * 8.);
    if (on > .01) {
      vec2 at = vUvS * uWin; float slip = step(.72, fract(sin(floor(at.y / 17.) * 5.3 + tick * 2.9) * 713.1)) * (fract(sin(tick * 1.7 + id) * 91.3) - .5) * .10;
      vec3 ink = texture2D(uTerm, clamp(vUvS + vec2(slip, 0.), .002, .998)).rgb; ink *= smoothstep(.10, .28, max(ink.r, max(ink.g, ink.b)));
      float band = step(.80, fract(sin(floor(at.y / 9.) * 3.1 + tick * 4.7 + id) * 417.7)), fine_ = pxW(at.y), scan = 1. - .5 * (1. - smoothstep(.25, .9, fine_)) * step(.5, fract(at.y * .5)), roll = exp(-pow(fract(at.y / 210. + uPass * 1.7 + h) - .5, 2.) * 90.);
      vec3 pic = (ink * 1.5 + vec3(.004, .026, .034) + vec3(.03, .17, .20) * band * st + vec3(.012, .075, .09) * roll) * scan;
      if (left <= 0.) { float shut = -left; pic = vec3(.50, .92, 1.) * (exp(-abs(vLoc.y) * (5. + 90. * shut)) * exp(-abs(vLoc.x) * 60. * max(0., shut - .10)) * .9 + .035); }
      if (vEF.y >= .5) pic = vec3(.04, .24, .27) * (vEF.y < 1.5 ? .3 : .7);
      live += pic * on * (.45 + .55 * ndv) * exp(-vec3(1.15, .52, .40) * length(cameraPosition - vW) * .0011) * (1. - smoothstep(3.3, 3.75, uPass));
    }
  }
  if (sea) col = cloudFog(seaFog(col, vW), vW) + min(live, vec3(3.));
  // Aerial perspective over the cloud sea: far birds fade a little toward the sky behind them
  if (sea && vW.y > uYs) col = mix(col, skyCol(-V), (1. - exp(-length(cameraPosition - vW) / 40000.)) * (1. - uIn));
  // The pane's cut edges (where the bright crack lines are) also step back behind the second-knock line and the hint
  if (vEF.y > .5 && uCk.y > 0.) col *= 1. - .9 * uCk.y * max(txtBox(uTxtA), txtBox(uTxtB));
  // The glass is dark, so once it cracks it is a mirror: whoever is looking sees themselves in it, a little out of line from piece to piece. Then each piece takes its bit of them along
  if (uYouK > 0. && vEF.y < .5) {
    vec3 n_ = mat3(viewMatrix) * N; vec2 at = vUvS + uYouAt + (n_.xy * .55 + (vec2(fract(vId * .618), fract(vId * .7548)) - .5) * .030) * vec2(uRes.y / uRes.x, 1.), o_ = min(at, 1. - at), line_ = abs(gl_FragCoord.xy / uRes - vec2(.5, uTxtA.z)) / vec2(1., max(uTxtA.w * 2.6, .02));
    col += texture2D(uYouT, clamp(at, .003, .997)).rgb * uYouK * smoothstep(-.25, -.02, min(o_.x, o_.y)) * (1. - .55 * uCk.y * step(uTxtA.x, uTxtA.y - 1e-4) * exp(-line_.y * line_.y) * smoothstep(uTxtA.y + .30, uTxtA.y, gl_FragCoord.x / uRes.x)) * (1. - smoothstep(.05, .3, max(col.r, max(col.g, col.b))));
  }
  // A near shard falls outside the focus plane. Reserve alpha > 1
  // for its circle of confusion, separate from the bubble thickness.
  float blur = sea ? smoothstep(1.82,2.67,uCk.x)*(1.-smoothstep(4.95,5.43,uCk.x))
    *(1.-smoothstep(65.,192.,length(cameraPosition-vW))) : 0.;
  gl_FragColor = vec4(col, 1.+blur);
}`;

const DUST_VS = `
attribute vec4 aRnd;
uniform float uTime; uniform float uDpr; uniform float uD; uniform vec2 uTiltPx; uniform float uShock; uniform vec2 uImpact;
varying float vTw; varying float vHue;
void main(){
  vec3 p = position;
  p.x += sin(uTime * (.12 + aRnd.x * .2) + aRnd.y * 6.283) * 26.;
  p.y += cos(uTime * (.1 + aRnd.y * .18) + aRnd.x * 6.283) * 22. + uTime * (4. + aRnd.z * 8.);
  p.y = mod(p.y + 1400., 2800.) - 1400.;
  float depth = clamp(-p.z / 1600., 0., 1.);
  p.xy += uTiltPx * (1. - depth);
  vec2 dv = p.xy - uImpact; float dl = length(dv) + 1.;
  p.xy += dv / dl * uShock * exp(-dl / 520.) * 260.;
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = (1. + aRnd.z * 2.6) * uDpr * (uD / max(50., -mv.z));
  vTw = .5 + .5 * sin(uTime * (1.2 + aRnd.w * 3.) + aRnd.x * 40.);
  vHue = aRnd.y;
}`;
const DUST_FS = `
uniform float uIgnite;
varying float vTw; varying float vHue;
void main(){
  float d = length(gl_PointCoord - .5);
  float a = smoothstep(.5, .1, d);
  vec3 warm = pow(vec3(1., .72, .5), vec3(2.2)), cool = pow(vec3(.7, .85, 1.), vec3(2.2));
  vec3 c = mix(warm, cool, step(.72, vHue)) * (.12 + 2.2 * pow(vTw, 10.)) * a * clamp(uIgnite, 0., 1.2);
  gl_FragColor = vec4(c, 1.);
}`;

// Molten gold: one point sprite per drop accumulated into a half-res density map; post-process thresholds it into liquid gold so nearby drops merge smoothly
const LIQ_VS = `
attribute float aSize; attribute float aHeat; attribute vec2 aFling;
uniform float uScale; uniform float uMax;
varying float vHeat; varying vec3 vLong;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.);
  gl_Position = aSize < .01 ? vec4(2., 2., 2., 1.) : projectionMatrix * mv;
  // Flung metal pulls out along its way: a fat head and a thin tail
  float pull = length(aFling); vLong = vec3(pull > 1e-3 ? aFling / pull * vec2(1., -1.) : vec2(1., 0.), 1. + pull);
  gl_PointSize = min(aSize * uScale / max(1., -mv.z), uMax) * vLong.z;
  vHeat = aHeat;
}`;
const LIQ_FS = `
varying float vHeat; varying vec3 vLong;
void main(){
  vec2 d = gl_PointCoord * 2. - 1.; float al = dot(d, vLong.xy), ac = dot(d, vec2(-vLong.y, vLong.x));
  ac *= vLong.z / mix(1., .30 + .70 * smoothstep(-1., .65, al), min(1., vLong.z - 1.));
  float r2 = al * al + ac * ac;
  if (r2 > 1.) discard;
  float f = (1. - r2) * (1. - r2);
  gl_FragColor = vec4(f, f * vHeat, 0., 1.);
}`;
// Post pass: shockwave refraction ring + liquid gold (normal from density gradient, scene reflection, specular toward ✻, residual heat glow)
const COMP_FS = `
// Alpha encodes bubble refraction on the dive (+1), travel on the flyby (-1).
uniform float uYs, uSeaT, uWet, uFilm, uOptics, uCapture, uShutter;
uniform vec2 uLens;
uniform mat4 uCamMat;
uniform sampler2D uNoise;
${LENS}
uniform sampler2D tDiffuse; uniform sampler2D uField; uniform vec2 uTexel; uniform float uAmt;
uniform vec4 uReturn;
uniform float uKnuckle;
uniform float uDraw; uniform vec2 uPit;
uniform vec4 uSeep[6]; uniform vec2 uSeepT;   // where the cracks let water through (x, y in screen heights, when, seed); seconds since the crack, how much is left
uniform vec4 uPoke[3]; uniform float uPokeOn; uniform vec2 uStarUv; uniform float uAspect; uniform vec2 uShockC; uniform vec3 uShock; uniform float uSoft;
uniform sampler2D uRays; uniform float uRaysK; uniform vec2 uRaySun; uniform float uBeamK; uniform float uBeamA; uniform vec4 uIce;
varying vec2 vUv;
vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
float hgt(vec2 uv){ return sqrt(clamp((texture2D(uField, uv).r - .32) / 1.4, 0., 1.)); }
void main(){
  vec2 asp = vec2(uAspect, 1.);
  vec2 dv = (vUv - uShockC) * asp;
  float dl = length(dv) + 1e-5, k = (dl - uShock.x) / uShock.y;
  float ring = exp(-k * k) * uShock.z;
  vec2 uv = vUv - dv / dl * ring * .028 / asp;
  // Knocks during the film: a ripple in the glass bends the picture as it runs out, and a hand-sized star of cracks catches the light, then closes
  float pokeRing = 0., pokeCrack = 0.;
  if (uPokeOn > .5) for (int i = 0; i < 3; i++) {
    vec4 kn = uPoke[i]; if (kn.z < 0.) continue;
    vec2 d = (vUv - (kn.xy * .5 + .5)) * asp; float l = length(d) + 1e-5, g = (l - kn.z * .75 - .012) / (.012 + .035 * kn.z), wave = exp(-g * g) * exp(-kn.z * 2.6);
    uv -= d / l * wave * (.020 - .012 * g) / asp; pokeRing += wave;
    // Nine straight cracks of different lengths with a kink or two, tied together by short chords
    float an = atan(d.y, d.x) + kn.x * 9., c = floor(an * 1.4323), h = fract(sin(mod(c, 9.) * 12.98 + kn.y * 78.2) * 43758.5), at = (c + .3 + .4 * h) / 1.4323;
    float kink = abs(fract(l * (17. + 9. * h) + h * 5.) - .5) - .25, reach = (.045 + .10 * h * h) * smoothstep(0., .05, kn.z), across = abs(sin(an - at) * l + .0045 * kink * smoothstep(0., .02, l)) / uTexel.y;
    float line_ = (1. - smoothstep(.2, .9, across * (.6 + 2.6 * l / reach))) * step(l, reach);
    float chord = l * cos(mod(an, .6982) - .3491), web = (1. - smoothstep(.2, .9, abs(chord - .016 - .012 * h) / uTexel.y)) * step(.45, h) + (1. - smoothstep(.2, .9, abs(chord - .038 - .014 * h) / uTexel.y)) * step(.72, h);
    pokeCrack += (line_ + .45 * web * smoothstep(.03, .06, kn.z) + exp(-l * l * 9000.) * 1.4) * (1. - smoothstep(.2, .95, kn.z + l * 2.5));
  }
  float blur = 0., edgeWater = 0.;
  vec2 filmRay = vec2(0.);
  if (uFilm > 0.) {
    float height = lensDrainDl(uv*2.-1.);
    float lip = exp(-abs(height)*2.25);
    float wetEdge = exp(-abs(height+.28)*1.3);
    // Measured across a finger's width: from one pixel to the next it jumps, and each jump cut the reflection below into a block
    vec2 at_=uv*2.-1.; float slope = clamp(.5*(lensDrainDl(at_+vec2(.05,0.))-lensDrainDl(at_-vec2(.05,0.)))/uAspect/max(.0005,lensDrainDl(at_+vec2(0.,.05))-height), -1., 1.);
    float wav = texture2D(uNoise, uv*vec2(1.2,.2)+uSeaT*.042).g;
    // Rivulets drag a little image down the back of the meniscus.
    vec2 film = texture2D(uNoise,uv*vec2(.39,.072)+vec2(0.,.14*uLensAge)).ag-.5;
    vec2 bend = vec2(-slope,1.)*lip*(.002+.003*wav)*tanh(height*.76);
    if (uWake.w>.001) {
      float dx=(uv.x*2.-1.-uWake.x)*uLens.x;
      float pull=uWake.w*exp(-abs(height)*.43-.24*dx*dx);
      bend+=pull*vec2(.006*sin(dx*3.2+uWake.y*26.),-.018*cos(dx*2.11-uWake.y*19.));
    }
    uv += (bend + wetEdge*film*vec2(.006,.008))/asp*uFilm;
    // The convex film images the sky upside-down just below the lip.
    // Wind breaks the reflection where the film is thinnest.
    vec2 normal = normalize(vec2(slope,1.));
    float depth = height+.68*film.y;
    edgeWater = uFilm*exp(-abs(depth+.21)*3.1)*(.12+.55*wav);
    filmRay = (normal*(.014-.006*depth)+film*.018)/asp;
    blur = (.00029+.00093*lip)*exp(-abs(height)*2.3)*uFilm;
  }
  // Spray sticks to the housing after the waterline falls away.
  // The heavy beads run first. Out-of-focus rims bend the image
  // across each bead and pick up small pieces of the sun's reflection.
  float glint = 0., beadShade = 1.;
  if (uLensAge>.49 && uLensAge<1.85 && uCapture>0. && (uFilm<=0. || lensDrainDl(vUv*2.-1.)>0.)) {
    vec2 q = (vUv-.5)*asp;
    for (int i=0; i<9; i++) {
      float j = float(i)+1.;
      vec3 seed = fract(vec3(j*.72313,j*.3191,j*.517)*j);
      float age = uLensAge-.54-.24*seed.x;
      float roll = max(0.,age-.13-.33*seed.y);
      float radius = .0038+.0098*seed.z*seed.z;
      vec2 point = vec2((seed.x-.5)*.91*asp.x,(seed.y-.62)*.65);
      point.y -= roll*roll*(.19+.72*seed.z);
      point.x += .003*sin(7.*age+16.*seed.z);
      vec2 d = q-point;
      d.y *= 1.-.33*smoothstep(.0,.44,roll);
      vec2 n = d/radius;
      float life = smoothstep(.0,.12,age)*(1.-smoothstep(.22,.57,roll));
      // A drop is a strong little lens with a clean edge: the whole sky upside down in it, dark along its top rim, bright along the bottom (with a soft wide edge it was a rubber ring)
      n += .13*vec2(sin(3.*atan(n.y,n.x)+seed.x*9.),cos(2.*atan(n.y,n.x)+seed.y*7.))*min(1.,length(n)); n *= .86;
      float l_ = length(n), fw_ = uTexel.y/radius*1.2, cap = 1.-smoothstep(1.-fw_,1.+fw_,l_), size_ = smoothstep(0.,.35,life); cap *= step(.02,life)*smoothstep(0.,.10,life);
      uv -= step(.5,cap)*size_*d*(1.+2.2*(.35+l_*l_*.8))/asp;
      beadShade *= 1.-.30*exp(-pow((l_-1.)/(1.6*fw_),2.))*smoothstep(0.,.1,life); beadShade *= 1.-cap*(.62*smoothstep(.55,1.,l_)*smoothstep(-.5,.7,n.y)+.10);
      glint += cap*(.55*exp(-22.*dot(n-vec2(-.30,.42),n-vec2(-.30,.42)))+.26*smoothstep(.62,.95,l_)*smoothstep(.2,1.,-n.y)*(1.-smoothstep(.95,1.02,l_)));
    }
  }
  // The glass is cracked and there is a sea behind it: water works its way out along the main cracks and runs down our side of the pane
  float wet = 0., wetGlint = 0.;
  if (uSeepT.x > 0. && uSeepT.y > 0.) {
    vec2 q = vUv * asp;
    for (int i = 0; i < 6; i++) {
      vec4 s = uSeep[i]; float a = uSeepT.x - s.z; if (a <= 0. || abs(q.x - s.x) > .03 || q.y > s.y + .02) continue;
      // It gathers into a bead at the crack, hangs, then lets go; it runs in starts, sticking and slipping
      float go = max(0., a - .35 - .3 * s.w), run = (.050 + .07 * s.w) * (go + .30 * sin(go * 4.6 + s.w * 9.) * smoothstep(0., .5, go) * .6) + .022 * go * go, y = s.y - q.y;
      float fat = asp.x > 1. ? 1.7 : 1.; run *= fat; float big = fat * (.0042 + .0044 * s.w) * smoothstep(0., .5, a), way = .0040 * sin(y * 46. + s.w * 20.) + .0022 * sin(y * 121. + s.w * 7.), endWay = .0040 * sin(run * 46. + s.w * 20.) + .0022 * sin(run * 121. + s.w * 7.);
      vec2 h = vec2(q.x - s.x - endWay, y - run); h.y *= h.y < 0. ? .62 : 1.; vec2 n = h / big; float bead = 1. - smoothstep(.72, 1.08, length(n));
      // What it leaves behind: a thin track, thinner the older it is, broken into small beads
      float left_ = step(0., y) * step(y, run), beads = .5 + .5 * sin(y * 210. + s.w * 31. + 3. * sin(y * 77.)), w = big * (.20 + .34 * smoothstep(run - .09, run, y) + .26 * beads * beads);
      vec2 m = vec2((q.x - s.x - way) / w, 0.); float track = left_ * (1. - smoothstep(.70, 1.12, abs(m.x))) * step(bead, .01);
      vec2 g = n * bead + m * track * .55; float c = max(bead, track * .8) * uSeepT.y;
      uv -= g * c * vec2(.017, -.017) / asp; wet = max(wet, c);
      wetGlint += uSeepT.y * (bead * (1.5 * exp(-7. * dot(n - vec2(-.34, -.42), n - vec2(-.34, -.42))) + .5 * smoothstep(.55, .98, length(n)) * smoothstep(-.2, .9, n.y)) + track * .55 * exp(-9. * (m.x + .4) * (m.x + .4)));
    }
  }
  // The reply travels out through the pane before the viewer can tap.
  // Displace the image below the glass, leaving the lettering still.
  float stress=0.;
  if (uKnuckle>0. && uKnuckle<.42) {
    vec2 gap=(vUv-uReturn.xy)*asp;
    float r=length(gap), x=r-uKnuckle*1.18;
    float decay=(1.-smoothstep(.04,.42,uKnuckle))*smoothstep(0.,.028,uKnuckle);
    stress=(exp(-6200.*x*x)-.54*exp(-3000.*(x+.03)*(x+.03)))*decay;
    uv+=gap/max(.005,r)*(.026*stress/asp);
    // Brief recoil of the whole pane, followed by the faster, finer modes.
    float recoil=sin(64.*uKnuckle)*exp(-19.*uKnuckle);
    uv+=recoil*(.047*gap+vec2(-.003,.009))/asp;
  }
  vec4 frame = texture2D(tDiffuse,uv);
  // Setting off: the whole sky is drawn out towards the edges before it comes apart into lines
  if (uDraw > 0.) {
    vec3 sum = frame.rgb; float j0 = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
    for (int i = 0; i < 30; i++) sum += texture2D(tDiffuse, mix(uv, vec2(.5), (float(i) + j0) / 30. * uDraw)).rgb;
    frame.rgb = mix(frame.rgb, sum / 31. * (1. + .9 * uDraw), smoothstep(0., .08, uDraw));
  }
  frame.rgb = frame.rgb * (1. + .55 * wet) + vec3(.010, .045, .065) * wet + vec3(.42, .86, 1.) * wetGlint * .75;
  vec3 col = frame.rgb * beadShade + vec3(1.,.71,.42)*glint + lin(vec3(1., .8, .6)) * ring * ring * .3;
  if (uOptics > 0.) {
    blur += max(0.,frame.a-1.)*.006;
    if (frame.a<.98) {
      float code = floor(frame.a*1024.+.5);
      float angle = mod(code,64.)*.09817477;
      vec2 bend = vec2(cos(angle),-sin(angle))*floor(code/64.)*.00218;
      vec3 through = texture2D(tDiffuse,uv+bend/asp).rgb;
      col = mix(col,through,.83)*(1.-.22*smoothstep(.0,.014,length(bend)));
      blur += .00089;
    }
  }
  col += (col * .9 + vec3(.05, .07, .09)) * pokeRing * .55 + vec3(.78, .90, 1.) * min(pokeCrack, 1.5) * .75;
  // During the flyby the alpha channel holds quantized speed and heading.
  if (uOptics < -.5 && frame.a < .98) {
    float packedV = floor(frame.a*1024.+.5);
    float theta = mod(packedV,64.)*(3.141593/64.);
    vec2 travel = vec2(cos(theta),sin(theta))*floor(packedV/64.)*.00024/asp;
    vec3 sum = col*2.;
    for (int i=1;i<=3;i++) {
      vec2 stepUV = travel*(float(i)/3.);
      sum += texture2D(tDiffuse,uv+stepUV).rgb+texture2D(tDiffuse,uv-stepUV).rgb;
    }
    col = sum*.125;
  }
  if (blur>.0001) {
    vec2 e = vec2(.52,1.)*blur/asp;
    col = col*.24+.19*(texture2D(tDiffuse,uv+e).rgb+texture2D(tDiffuse,uv-e).rgb
      + texture2D(tDiffuse,uv+e*vec2(-1.,.46)).rgb+texture2D(tDiffuse,uv-e*vec2(-1.,.46)).rgb);
  }
  if (edgeWater>.01) {
    // Reflected sunlight rides on top of the defocused scene.
    vec3 reflection = vec3(0.);
    for (int j=-4;j<=4;j++){
      vec2 offset=vec2(.0012,.0014)*float(j);
      reflection+=texture2D(tDiffuse,uv+filmRay+offset).rgb/9.;
    }
    vec3 spill = texture2D(tDiffuse,uv+filmRay*1.17).rgb;
    // Only bright, reflected skylight survives the broken film.
    // Do not reproduce silhouettes a second time below the interface.
    col += edgeWater*max(vec3(0.),reflection-col)*vec3(.68,.79,.86);
    col += edgeWater*vec3(.21,.15,.095)*max(spill.r-.32,0.);
  }
  if (uAmt > 0.) {
    vec4 fs = texture2D(uField, vUv);
    float f = fs.r, w = fwidth(f) * .8 + 1e-4;
    float a = smoothstep(.36 - w, .36 + w, f) * uAmt;
    // Its light spills onto what is behind it
    col += lin(vec3(1., .34, .07)) * smoothstep(.0, .36, f) * (1. - a) * uAmt * .30;
    if (a > .001) {
      vec2 ex = vec2(uTexel.x, 0.), ey = vec2(0., uTexel.y);
      vec3 n = normalize(vec3((hgt(vUv - ex) - hgt(vUv + ex)) * 1.8, (hgt(vUv - ey) - hgt(vUv + ey)) * 1.8, 1.));
      float heat = clamp(fs.g / max(f, 1e-4), 0., 1.);
      vec3 F0 = vec3(1., .71, .29), F = F0 + (1. - F0) * pow(max(0., 1. - n.z), 5.);
      vec3 R = reflect(vec3(0., 0., -1.), n), Ls = normalize(vec3(normalize((uStarUv - vUv) * asp + 1e-5), .15));
      // Straight out of the burst it is liquid and still white-hot inside: thick parts glow from within, a skin of darker orange forms at the edges and in
      // the folds, and only over that skin does it mirror things. Slow folds in the flat tops keep a wide pool from going to one plain colour
      vec2 fl = (vUv - uStarUv) * asp; float fr = length(fl), fa = atan(fl.y, fl.x);
      float fold = sin(fa * 9. + 46. * fr + 3. * sin(fr * 38. - fa * 4.)) * .5 + sin(fa * 21. - fr * 95. + 2.2 * sin(fa * 13.)) * .3;
      vec2 radial = fl / max(fr, 1e-4);
      n = normalize(n + vec3(vec2(-radial.y, radial.x) * fold * .42 + radial * .22 * sin(fr * 120. + fold * 2.), 0.) * smoothstep(.45, 1.1, f));
      R = reflect(vec3(0., 0., -1.), n); F = F0 + (1. - F0) * pow(max(0., 1. - n.z), 5.);
      float deep = smoothstep(.40, 5.5, f + 1.1 * fold * min(f, 2.)), skin = smoothstep(-.7, .5, fold) * (1. - .8 * deep);
      vec3 melt = mix(lin(vec3(.72, .15, .02)), lin(vec3(1., .54, .10)) * .92, smoothstep(.0, .45, deep));
      melt = mix(melt, lin(vec3(1., .78, .40)) * 1.25, smoothstep(.45, 1., deep));
      melt *= mix(1., .42, skin);
      vec3 env = lin(vec3(1., .80, .50)) * (1.5 * smoothstep(.30, .62, R.y) * smoothstep(.98, .70, R.y) + .5 * smoothstep(-.2, -.7, R.y))
        + lin(vec3(1., .74, .42)) * 2.2 * pow(max(dot(R, Ls), 0.), 9.);
      float spec = pow(max(dot(n, normalize(Ls + vec3(0., 0., 1.))), 0.), 90.);
      vec3 gold = melt + F * env * (.22 + .5 * skin) + vec3(1., .90, .70) * spec * 1.6;
      gold = mix(gold, gold * .35 + mix(lin(vec3(1., .47, .09)) * 1.35, lin(vec3(1., .85, .58)) * 2.05, smoothstep(.62, 1., heat) * .62 + .48 * smoothstep(1.1, 4., f) * smoothstep(.5, .8, heat)), .6 * smoothstep(.35, .95, heat));
      col = mix(col, gold, a);
    }
  }
  // High dynamic range underwater: soft-compress highlights to avoid clipping (release in space so sparks and molten gold glare brightly)
  if (uSoft > 0.) { vec3 e = max(col - .7, 0.); col = mix(col, col - e + e / (1. + e * 1.3), uSoft); }
  // Sky: god rays streaming through gaps in the flock (added after the highlight compression, which would flatten them near the sun). Once the birds form ✻ in front of the sun, the light bursts out
  // through the 8 gaps between its spokes (uBeamA = screen angle of spoke 0), broken into fine streaks
  if (uRaysK > 0.) {
    float bm = 1.;
    if (uBeamK > 0.) {
      vec2 d = (vUv - uRaySun) * asp;
      float a = atan(d.y, d.x), x = (a + 3.14159265) / 6.2831853 * 96.;
      float i = floor(x), f = fract(x), h0 = fract(sin(mod(i, 96.) * 78.233) * 43758.5), h1 = fract(sin(mod(i + 1., 96.) * 78.233) * 43758.5);
      float streak = mix(h0, h1, f * f * (3. - 2. * f));
      bm = mix(1., (.54 + .91 * pow(.5 - .5 * cos(8. * (a - uBeamA)), 2.)) * (.49 + .98 * streak), uBeamK);
    }
    col += texture2D(uRays, vUv).rgb * uRaysK * bm * .50;
  }
  // Up here the air is full of ice. As the birds close into the ✻ a 22° halo opens round it: red and sharp inside, thinning to blue outside, with a sun dog
  // on either hand and a pair of wings where it touches the top. uIce: strength, radius, how far it has opened, height of the horizon
  if (uIce.x > .001) {
    vec2 d = (vUv - uRaySun) * asp; float r = length(d) / uIce.y, ang = atan(d.y, d.x);
    float veil = .5 + .5 * sin(ang * 3. + 1.7 + .8 * sin(ang * 5.)) * sin(ang * 7. - .6), low = mix(.10, 1., smoothstep(-.03, .015, vUv.y - uIce.w));
    vec3 x = (r - vec3(1., 1.022, 1.046)) / vec3(.030, .036, .042), ring = exp(-max(x, 0.) * 1.15) * smoothstep(-1., .2, x);
    float sweep = smoothstep(0., .25, uIce.z * 1.25 - abs(ang - 1.5708 + (ang < -1.5708 ? 6.28318 : 0.)) / 3.1416);
    // Inside the ring the sky is a shade darker, as it is
    col *= 1. - .10 * uIce.x * smoothstep(1.02, .93, r) * smoothstep(.12, .5, r) * low;
    col += vec3(1., .86, .74) * ring * uIce.x * sweep * (.14 + .30 * veil) * low;
    // Wings on the top, dogs at the sides with a pale tail drawn outward
    float top = d.y / uIce.y - 1.015 - .55 * pow(abs(d.x) / uIce.y, 2.) * (1. - .5 * abs(d.x) / uIce.y);
    col += vec3(1., .88, .74) * uIce.x * smoothstep(.55, 1., uIce.z) * .42 * exp(-pow(top / .032, 2.)) * exp(-pow(d.x / uIce.y / .42, 2.));
    vec2 g = vec2(abs(d.x) / uIce.y - 1.06, d.y / uIce.y); float out_ = max(g.x, 0.), dog = exp(-g.y * g.y / (.0052 / (1. + 9. * out_))) * smoothstep(-.085, .0, g.x);
    vec3 hue = mix(vec3(1.25, .50, .20), mix(vec3(1.1, 1., .62), vec3(.82, .92, 1.1), smoothstep(.03, .10, g.x)), smoothstep(-.045, .02, g.x));
    col += hue * dog * exp(-out_ * 6.5) * uIce.x * smoothstep(.35, .8, uIce.z) * .62;
    col += vec3(1., .90, .80) * exp(-pow(g.y / .012, 2.)) * smoothstep(-.6, .1, g.x) * exp(-out_ * 1.6) * uIce.x * .10 * smoothstep(.5, 1., uIce.z);
  }
  // Keep the colour ratios of bright surfaces as they approach
  // saturation. The emissive core still feeds the optical bloom pass.
  if (uCapture > 0.) {
    vec2 radial = (vUv-.5)*asp;
    float radius = dot(radial,radial)/(1.+asp.x*asp.x);
    float lum = max(0.,dot(col,vec3(.2126,.7152,.0722)));
    vec3 exposed = mix(vec3(lum),col,.89+.09*smoothstep(.03,.37,lum));
    float white = max(0.,lum-.54);
    exposed *= (1.-.62*radius)*(1.-.26*white/(.45+white));
    exposed *= mix(.91,1.09,smoothstep(0.,.37,lum));
    // Sensor shot noise follows the square root of the irradiance.
    vec2 pixel = gl_FragCoord.xy + vec2(13.,37.)*uShutter;
    float noise = fract(52.9829189*fract(dot(pixel,vec2(.06711056,.00583715))))-.5;
    exposed += .018*noise*sqrt(min(lum,1.));
    col = mix(col,max(exposed,vec3(0.)),uCapture);
  }
  if (uReturn.z>0.) {
    vec2 q=(vUv-uReturn.xy)*asp;
    float age=uReturn.z;
    float press=exp(-15.*abs(uKnuckle));
    float dent=(1.-smoothstep(.056,.285,uKnuckle))*smoothstep(-.04,.023,uKnuckle);
    float indent=length(q*vec2(1.,.84));
    col+=dent*vec3(.53,.33,.19)*exp(-abs(indent-.021)*303.);
    float echo=max(0.,stress)*smoothstep(.16,.37,abs(q.x)+.5*abs(q.y));
    col+=vec3(1.,.63,.34)*(.057*echo+1.47*press*exp(-57.*length(q)));
    vec2 xy=abs(q)-vec2(.005,.009)*(1.+.68*press);
    float box=1.-smoothstep(-.0007,.0007,max(xy.x,xy.y));
    col=mix(col,vec3(.97,.28,.092),box*smoothstep(.96,1.,age)*uReturn.w);
  }
  gl_FragColor = vec4(col, 1.);
  // One bad pixel here would be spread by the bloom into a black frame
  if (!(dot(gl_FragColor.rgb, vec3(1.)) < 1e5)) gl_FragColor.rgb = vec3(0.);
  // No glow gathers inside the hole: the bloom that comes next only adds, so the dark goes in owing it some
  if (uPit.x > 0.) gl_FragColor.rgb -= vec3(.092, .074, .044) * (1. - smoothstep(uPit.x * .80, uPit.x * .97, length((vUv - .5) * vec2(uAspect, 1.)))) * smoothstep(.008, .028, uPit.x) * uPit.y;
}`;

let renderer = null;
try { renderer = new THREE.WebGLRenderer({ canvas: $('#gl'), antialias: false, powerPreference: 'high-performance' }); }
catch (e) { document.documentElement.classList.add('nogl'); }

const ui = $('#ui'), gridEl = $('#grid'), cap = $('#cap'), fade = $('#fade'), sndBtn = $('#snd'), skipBtn = $('#skip'), langBtn = $('#lang');
// The grid stays out of Tab order and screen readers until it is actually on screen
const uiShown = on => { ui.classList.toggle('on', on); ui.inert = !on; };
const links = [...gridEl.children];
// Page chrome in the visitor's language (content.js picks it). The language button reloads the page in the other one.
{
  const u = TEXT.ui, root = document.documentElement;
  root.lang = u.html; document.title = u.title; root.style.setProperty('--snd-w', u.sndW);
  $('.bar strong').textContent = u.brand; gridEl.setAttribute('aria-label', u.grid);
  links.forEach((a, i) => { if (SITES[i][3]) { a.href = SITES[i][3]; a.removeAttribute('role'); a.removeAttribute('tabindex'); } else { a.removeAttribute('href'); a.setAttribute('role', 'button'); a.tabIndex = 0; } a.textContent = SITES[i][0]; a.setAttribute('aria-label', `${i + 1} ${SITES[i][0]}`); });
  skipBtn.textContent = u.skip; sndBtn.textContent = TEXT.sound.off; sndBtn.hidden = false; $('.sr').textContent = u.sr;
  $('#again').setAttribute('aria-label', u.again); $('#again .lbl').textContent = ' ' + u.again;
  const [to, label] = u.other;
  langBtn.textContent = label; langBtn.lang = to; langBtn.hidden = false;
  langBtn.addEventListener('click', () => {
    try { localStorage.setItem('bts-lang', to); } catch (e) { /* storage blocked: the URL still carries it */ }
    const url = new URL(location.href); url.searchParams.set('lang', to); location.replace(url);
  });
}
let mode = 'start';
// Where the film was opened from, to go back to: the terminal, or the offer (offer.js) over whatever was behind it
let filmFrom = null;
const film=watchFilm(LANG,TEXT.ui,()=>{
  filmFrom={mode,asked:offer.open};
  if(offer.open) offer.hide();
  else if(way()==='live') choose('film');
  stopTyping();
  mode='film';
  termCanvas.classList.add('gone');
  sndBtn.hidden=langBtn.hidden=true;
  skipBtn.hidden=false;
},(ended,skip)=>{
  sndBtn.hidden=false;
  if(ended || skip) {
    if(ended) try { localStorage.setItem(SEEN,'1'); } catch {}
    imgReady.then(()=>{ enterSteady(false); wakeSound(); });
    return;
  }
  mode=filmFrom.mode;
  if(mode==='start') termCanvas.classList.remove('gone');
  if(mode!=='intro') langBtn.hidden=false;
  if(filmFrom.asked) { putOffer(); return; }
  startTyping(true);
  film.show(true);
  $('#watch').focus();
});
let tiles = [], targets = null, shards = [], N = 0, stateArr = null, stateTex = null;
// The background school sits after the shards in the mesh; until its first fish appears only the shards' vertices are drawn
let flock, bank, palm, ask, crowd, idler, crowdKey = '', lastFold = 0;
let tIntro = 0, simT = 0, introSpeed = 1, ignite = 0, time = 0;
const freezeAt = qs.has('freeze') ? +qs.get('freeze') : -1;
let hover = -1, exitTile = -1, exitUrl = '', exitT0 = 0, exitGone = false;
const tilt = { x: 0, y: 0 }, tiltT = { x: 0, y: 0 };
const gridC = { x: 0, y: 0 };
const FOV = 40;
let D = 1;
const camDist = () => (H / 2) / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
const RES = 12, TH = 6;
let crackInfo = null, leadS = null;
const domeO = {};
// First knock: when the crack reaches one edge of a shard, how bright and how wide its line is. Three main cracks race out first,
// the other spokes follow, then the rings in two beats; lines are thick and bright at the impact and fade to hairlines far out.
// Screen-border edges are not cracks. Returns [time, brightness, width]
function crackEdge(mx, my, ex, ey) {
  const C = crackInfo, P = C.P, r = Math.hypot(mx - P[0], my - P[1]), rn = Math.min(1, r / C.R);
  if (Math.abs(mx) > W / 2 - 1.5 || Math.abs(my) > H / 2 - 1.5) {
    const el = Math.hypot(ex, ey) || 1;
    if ((Math.abs(Math.abs(mx) - W / 2) < 1.5 && Math.abs(ex) / el < .05) || (Math.abs(Math.abs(my) - H / 2) < 1.5 && Math.abs(ey) / el < .05)) return [9, 0, 1];
  }
  if (r < 4) return [0, 1.6, 2.6];
  let best = 1e9, bk = -1;
  C.spk.forEach((pl, k) => {
    for (let j = 0; j < pl.length - 1; j++) {
      const a = pl[j], b = pl[j + 1], dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1;
      const u = Math.max(0, Math.min(1, ((mx - a[0]) * dx + (my - a[1]) * dy) / l2)), d = Math.hypot(mx - a[0] - dx * u, my - a[1] - dy * u);
      if (d < best) { best = d; bk = k; }
    }
  });
  const el = Math.hypot(ex, ey) || 1, rad = Math.abs((mx - P[0]) * ex + (my - P[1]) * ey) / (r * el), near = Math.exp(-r / 260);
  if (best < 7 && rad > .6) {
    if (C.main.includes(bk)) return [.14 * rn, 1.5 * (.35 + .65 * Math.exp(-r / 600)), 1.4 + 1.6 * Math.exp(-r / 400)];
    return [.045 + .2 * rn, .22 + .95 * near, .65 + 1.1 * near];
  }
  // Rings: dense round the impact, only broken arcs far out (some sectors of the outer rings stay uncracked)
  let j = 0; C.radii.forEach((R, i) => { if (Math.abs(R - r) < Math.abs(C.radii[j] - r)) j = i; });
  const sec = Math.floor(((Math.atan2(my - P[1], mx - P[0]) + TAU) % TAU) / TAU * C.spk.length), hs = Math.abs(Math.sin(j * 127.1 + sec * 311.7) * 43758.5) % 1;
  const skip = rn > .3 && hs < .35 + .5 * rn ? .06 : 1;
  return [Math.max((j % 2 ? .15 : .09) + .13 * rn, .065 + .2 * rn), (.02 + 1.25 * Math.exp(-r / 75)) * skip, .4 + .9 * near];
}
// Timeline (seconds since first knock): crack & hold for second knock → slow-mo burst → bullet time side orbit → dive into sea → sky → space (in sea.js, sky.js, space.js)
// → time freezes before the black hole, waiting for the third knock → the void cracks and shatters like glass → burst, molten gold splashes into the 9 tiles to cast the 3x3 grid
const T_HOLD = .36, T_BURST = .4, T_ORB0 = .78, T_ORB1 = ST.DIVE;
const T_BANG = SPU.BANG;
// Simulation clock at t seconds since first knock (with bullet time)
const simAt = t => { let a = 0; for (let x = 0; x < t; x += 1 / 240) a += Math.min(1 / 240, t - x) * slowmo(x); return a; };
const SIM_DIVE = simAt(ST.DIVE);
const paceDur = (a,d) => elapsed(a+d)-elapsed(a);
setCamTail(SKY_KEYS);
const Q0 = [0, 0, 0, 1];

let camera, composer, scene, bgMat, shardMat, shardMesh, dustMat, termTex = null, atlasTex = null, voidBg = null, dustPts = null, wins = null, halos = null, wakes = null, roomMesh = null, roomMat = null, sea = null, sky = null, space = null;
let comp = null, rays = null, inside = null, insidePass = null, scenePass = null, fieldRT = null, liqScene = null, liqPts = null, liqMat = null, sparkPts = null;
const SW = new THREE.Vector3(), v3 = new THREE.Vector3(), camL = new THREE.Vector3();
let starR0 = 240, ringR0 = 200, castT = [], castOrder = [], castEnd = 0;
let drops = [], liqOn = false, sparkOn = false, castOn = false, holding = false, knockP = [0, 0], cueI = 0, reTimer = 0, tilePlayed = null;
let camYaw = 0, camPitch = 0, shockR = 0, shockA = 0, shockAtStar = false;
// Third knock: wait3 = paused before the black hole; knock3 = impact coords (screen-centered, y up); pane = the fracturing glass layer
let wait3 = false, knock3 = null, sayAt = -1, sayTimer = 0, pane = null, paneCam = null;
// The intro's plan is kept (seed, first knock) so a rotation or window resize mid-intro can lay it out again at the new size
let introSeed = 0, knock1 = [0, 0];
const orbit = { yaw: 0, ax: 0, ay: 0, az: 0 };

if (renderer) {
  renderer.setPixelRatio(RS);
  renderer.setSize(W, H, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  scene = new THREE.Scene();
  D = camDist();
  camera = new THREE.PerspectiveCamera(FOV, W / H, 10, 60000);  // Camera sits 20k+ units from the black hole in space
  camera.position.set(0, 0, D);
  const rt = new THREE.WebGLRenderTarget(W * RS, H * RS, { type: THREE.HalfFloatType, samples: DPR >= 2 ? 2 : 4 });
  composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(RS); composer.setSize(W, H);
  scenePass = new RenderPass(scene, camera); composer.addPass(scenePass);
  // The back of the screen, drawn over the hole's shadow as the lens falls to it, then on its own once it fills the frame
  inside = createInside();
  insidePass = new RenderPass(inside.scene, inside.camera); insidePass.clear = false; insidePass.clearDepth = true; insidePass.enabled = false;
  composer.addPass(insidePass);
  rays = new RaysPass();
  composer.addPass(rays);
  comp = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uField: { value: null }, uTexel: { value: new THREE.Vector2() }, uAmt: { value: 0 },
      uDraw: { value: 0 }, uPit: { value: new THREE.Vector2() }, uSeep: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }, uSeepT: { value: new THREE.Vector2(-1, 0) }, uStarUv: { value: new THREE.Vector2(.5, .5) }, uAspect: { value: 1 }, uShockC: { value: new THREE.Vector2(.5, .5) }, uShock: { value: new THREE.Vector3(0, .05, 0) }, uPoke: pokes, uPokeOn: { value: 0 }, uSoft: { value: 0 },
      uRays: { value: null }, uRaysK: { value: 0 }, uRaySun: { value: null }, uBeamK: { value: 0 }, uBeamA: { value: 0 }, uIce: { value: new THREE.Vector4() } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: COMP_FS,
  });
  // ShaderPass clones its uniforms (textures and vectors included): hand it the live rays target and sun position afterwards
  comp.uniforms.uRays.value = rays.texture; comp.uniforms.uRaySun.value = rays.sun;
  comp.uniforms.uPoke = pokes;   // the pass copies what it is given; this one is shared with everything that jumps
  comp.enabled = false;
  composer.addPass(comp);
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(W, H), .62, .42, 1.25));
  composer.addPass(new OutputPass());
  fieldRT = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });

  const faces = document.createElement('canvas'); faces.width = 42; faces.height = 9;
  { const f = faces.getContext('2d'); f.fillStyle = '#000'; f.fillRect(0, 0, 42, 9); f.fillStyle = '#fff'; sprites.forEach((rows, i) => rows.forEach((row, y) => { for (let x = 0; x < 14; x++) if (row[x] === '#') f.fillRect(i * 14 + x, y, 1, 1); }));
    f.fillStyle = '#000'; [[4, 9, 2], [18, 23, 3], [32, 37, 3]].forEach(([l, r, y]) => { f.fillRect(l, y, 1, 2); f.fillRect(r, y, 1, 2); }); }
  const faceTex = new THREE.CanvasTexture(faces); faceTex.minFilter = faceTex.magFilter = THREE.NearestFilter; faceTex.generateMipmaps = false;
  bgMat = new THREE.ShaderMaterial({
    uniforms: {
      uHey: { value: new THREE.Vector3(0, 0, -1) }, uFar: { value: 0 }, uBeat: { value: [0, .36, 0, 0, 0, 0, 0, 0] }, uBeats: { value: 2 }, uBack: { value: [0, 1, 2].map(() => new THREE.Vector3()) }, uInk: { value: ink.map(k => new THREE.Color(k)) }, uFaces: { value: faceTex }, uRes: { value: new THREE.Vector2(W * RS, H * RS) }, uDpr: { value: RS }, uStar: { value: new THREE.Vector2(W / 2, H / 2) },
      uCast: {value:0}, uStarR: { value: 240 }, uIgnite: { value: 0 }, uTime: { value: 0 }, uPar: { value: new THREE.Vector2() }, uSky: { value: new THREE.Vector2() } },
    vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: BG_FS, depthTest: false, depthWrite: false,
  });
  const bgGeo = new THREE.BufferGeometry();
  bgGeo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  voidBg = new THREE.Mesh(bgGeo, bgMat); voidBg.frustumCulled = false; voidBg.renderOrder = -10; scene.add(voidBg);
  sea = createSea(renderer, scene, W, H, RS); sea.on = false;
  for (const name of ['uYs','uSeaT','uWet','uWake','uLensAge','uNoise','uCamMat','uLens']) comp.uniforms[name] = sea.U[name];
  comp.uniforms.uReturn = {value:new THREE.Vector4()};
  comp.uniforms.uKnuckle = {value:-1};
  comp.uniforms.uCapture = { value: 0 }; comp.uniforms.uShutter = { value: 0 };
  comp.uniforms.uFilm = { value: 0 }; comp.uniforms.uOptics = { value: 0 };
  sky = createSky(renderer, sea.U, W, H, RS, scene);
  space = createSpace(scene, W, RS);

  wins = createWindows(renderer, POSTERS, TITLES, imgs, FONTS); atlasTex = wins.texture;
  const blank = new THREE.DataTexture(new Uint8Array([38, 38, 36, 255]), 1, 1); blank.needsUpdate = true;
  stateTex = new THREE.DataTexture(new Float32Array(20), 1, 5, THREE.RGBAFormat, THREE.FloatType); stateTex.needsUpdate = true;
  shardMat = new THREE.ShaderMaterial({
    uniforms: { ...sea.U, uYouT: {value:null}, uYouK: {value:0}, uYouAt: {value:new THREE.Vector2()}, uPoke: pokes, uFaces: {value: Array.from({length:3},()=>new THREE.Vector4())}, uPart: {value:new THREE.Vector4()}, uPartAx: {value:new THREE.Vector4()}, uPartR: {value:1}, uGuides: {value:new THREE.Vector3(-1,-1,-1)}, uBow: {value:new THREE.Vector3()}, uCk: { value: new THREE.Vector2(0, 0) }, uState: { value: stateTex }, uLive: {value:1}, uWin: {value:new THREE.Vector2(W,H)}, uPx: {value:1}, uCasting: {value:false}, uSeams: {value:1}, uTerm: { value: blank }, uAtlas: { value: atlasTex }, uStarW: { value: new THREE.Vector3(0, 0, -380) }, uIgnite: { value: 0 }, uSeaOn: { value: 0 }, uPxK: { value: DPR / RS }, uTxtA: { value: new THREE.Vector4(0, 0, 0, 0) }, uTxtB: { value: new THREE.Vector4(0, 0, 0, 0) } },
    vertexShader: SHARD_VS, fragmentShader: SHARD_FS, side: THREE.DoubleSide,
  });
  // The room behind the glass: the tile's own scene, unbroken, shown only as we go in
  roomMat = new THREE.ShaderMaterial({ uniforms: { uAtlas: { value: atlasTex }, uCell: { value: new THREE.Vector2() }, uK: { value: 0 }, uWide: { value: 1 }, uFlood: { value: new THREE.Color() }, uDark: { value: 1 } }, transparent: true,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    // A short zoom blur along the way in keeps it a rush of colour, not an enlarged picture. uWide > 1: the sheet reaches past the scene, which melts into
    // its own dark at the edges, for a tile that stays and performs instead of leading somewhere
    fragmentShader: `uniform sampler2D uAtlas; uniform vec2 uCell; uniform float uK, uWide, uDark; uniform vec3 uFlood; varying vec2 vUv;
      void main(){ vec3 c = vec3(0.); float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
        for (int i = 0; i < 9; i++) { vec2 p = .5 + (vUv - .5) * uWide * (1. - uK * uK * .30 * (float(i) + n) / 9.); c += texture2D(uAtlas, (uCell + clamp(p, .004, .996)) / 3.).rgb; }
        c *= (1. + .5 * uK * uK) / 9.; vec2 q = abs(vUv - .5) * uWide; float in_ = uWide > 1. ? (1. - smoothstep(.36, .5, q.x)) * (1. - smoothstep(.36, .5, q.y)) : 1.;
        gl_FragColor = vec4(mix(uFlood, c, in_), mix(uDark, 1., in_)); }` });
  roomMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), roomMat); roomMesh.visible = false; scene.add(roomMesh);
  shardMesh = new THREE.Mesh(new THREE.BufferGeometry(), shardMat); shardMesh.frustumCulled = false; scene.add(shardMesh);
  halos = createHalos(shardMat.uniforms); scene.add(halos); wakes = createWakes(shardMat.uniforms); scene.add(wakes);
  flock = createFlock(shardMat.uniforms); scene.add(flock);
  bank = createBank(shardMat.uniforms); scene.add(bank);
  palm = createHand(shardMat.uniforms); scene.add(palm); ask = createAsk(shardMat.uniforms); scene.add(ask);
  idler = createIdler(); scene.add(idler);
  crowd = createOthers(new THREE.PlaneGeometry(1, 1)); crowd.renderOrder = -9; scene.add(crowd);

  const ND = W < 700 ? 1500 : 3200;
  const dp = new Float32Array(ND * 3), dr = new Float32Array(ND * 4);
  for (let i = 0; i < ND; i++) {
    dp[i * 3] = (Math.random() - .5) * (W * 1.9 + 600); dp[i * 3 + 1] = (Math.random() - .5) * 2800; dp[i * 3 + 2] = -1600 + Math.random() * 1750;
    for (let k = 0; k < 4; k++) dr[i * 4 + k] = Math.random();
  }
  const dg = new THREE.BufferGeometry();
  dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); dg.setAttribute('aRnd', new THREE.BufferAttribute(dr, 4));
  dustMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uDpr: { value: RS }, uD: { value: D }, uTiltPx: { value: new THREE.Vector2() }, uShock: { value: 0 },
      uImpact: { value: new THREE.Vector2() }, uIgnite: { value: 0 } },
    vertexShader: DUST_VS, fragmentShader: DUST_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  dustPts = new THREE.Points(dg, dustMat); dustPts.frustumCulled = false; dustPts.renderOrder = 5; scene.add(dustPts);

  liqMat = new THREE.ShaderMaterial({ uniforms: { uScale: { value: 1 }, uMax: { value: 40 } }, vertexShader: LIQ_VS, fragmentShader: LIQ_FS,
    transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending });
  liqPts = new THREE.Points(new THREE.BufferGeometry(), liqMat); liqPts.frustumCulled = false;
  liqScene = new THREE.Scene(); liqScene.add(liqPts);
  // Sparks and molten gold share the same drops: sparks glow additively in the main pass, molten gold renders separately to the density map
  sparkPts = new THREE.Points(liqPts.geometry, space.sparkMat); sparkPts.frustumCulled = false; sparkPts.renderOrder = 6; scene.add(sparkPts);
  sizeField();
}
function sizeField() {
  const fw = Math.max(1, Math.round(W * RS / 2)), fh = Math.max(1, Math.round(H * RS / 2));
  fieldRT.setSize(fw, fh);
  comp.uniforms.uField.value = fieldRT.texture; comp.uniforms.uTexel.value.set(1 / fw, 1 / fh); comp.uniforms.uAspect.value = W / H;
  liqMat.uniforms.uScale.value = D * RS / 2; liqMat.uniforms.uMax.value = fh * .07;
}
// Resize every render target to the current window size and render scale RS
function fitGL() {
  renderer.setPixelRatio(RS); renderer.setSize(W, H, false); composer.setPixelRatio(RS); composer.setSize(W, H);
  if (shardMat) shardMat.uniforms.uPxK.value = DPR / RS;
  bgMat.uniforms.uRes.value.set(W * RS, H * RS); bgMat.uniforms.uDpr.value = dustMat.uniforms.uDpr.value = RS;
  space.setDpr(RS); sizeField(); sea.resize(W, H, RS); sky.resize(W, H, RS);
}
function setScale(s) { if (s !== RS) { RS = s; fitGL(); } }

// The intro is drawn at the screen's full clarity or not at all. Before it starts, the black hole filling the screen is timed off-screen at quarter size and
// scaled up to a whole frame. Past SLOW the device is offered the film instead (offer.js). The line is cinema's 24 frames a second: slower than that and motion
// falls apart into stills. Other shots cost up to twice as much, so a device just inside the line can still fall behind later; watchSpeed catches that one.
// Timed with a 1-pixel readPixels after the draws (GPU work is async), on wall-clock timers, not animation frames, so a hidden tab can't skew it.
// For tests: ?tier=high never offers, skip offers before the start, slow offers on the way, mid and low also draw at a lower scale
const PROBE_T = SPU.FALL0 + .5, SLOW = 1000 / 24;
const PROBE_K = 1.6;   // heaviest full frame (post-processing included) ÷ probe shader alone at the same pixel count (29.8 vs 18.8 ms on the reference Mac)
let tier = null;
function probeTier() {
  if (tier) return tier;
  const f = qs.get('tier');
  if (f) tier = { s: f === 'low' ? .75 : f === 'mid' ? Math.min(DPR, 1) : DPR, skip: f === 'skip', slow: f === 'slow', ms: 0, forced: true };
  else if (way() === 'live') tier = { s: DPR, skip: false, ms: 0 };   // they have been told, and want it anyway
  else tier = judge(measureTier(false));
  return (window.__tier = tier);
}
// A one-off stall (page still loading, another app busy, a graphics chip still asleep) must not cost a capable device the intro: it takes a second slow probe,
// this one run on a chip that has been warmed up, and the better of the two counts
function reprobeTier() { const first = tier.ms; return (window.__tier = tier = { ...judge(Math.min(first, measureTier(true))), first }); }
const judge = ms => ({ s: DPR, skip: ms > SLOW, ms: +ms.toFixed(1) });
// Full-frame ms of the heaviest shot, at full clarity
function measureTier(warm) {
  const w = Math.max(64, Math.round(W * DPR / 2)), h = Math.max(64, Math.round(H * DPR / 2));
  const rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false }), px = new Uint8Array(4);
  const sc = new THREE.Scene(), bh = new THREE.Mesh(space.mesh.geometry, space.mesh.material);
  bh.frustumCulled = false; sc.add(bh);
  const pose = spaceCam(PROBE_T, null, { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), fov: FOV });
  const cam = new THREE.PerspectiveCamera(pose.fov, W / H, 10, 60000);
  cam.position.copy(pose.pos); cam.quaternion.copy(pose.quat); cam.updateMatrixWorld();
  space.frame(cam, renderer, PROBE_T, true);
  space.U.uRes.value.set(w, h); space.U.uPix.value = pose.fov * Math.PI / 180 / h;
  // Several draws to one reading: some browsers' clocks only tick once a millisecond
  const draw = n => { const t0 = performance.now(); for (let i = 0; i < n; i++) { renderer.render(sc, cam); renderer.readRenderTargetPixels(rt, 0, 0, 1, 1, px); } return (performance.now() - t0) / n; };
  renderer.setRenderTarget(rt);
  draw(1);   // compiles the black hole shader (also spares a hitch when it first appears)
  if (warm) for (const t0 = performance.now(); performance.now() - t0 < 300;) draw(1);
  const ms = warm ? Math.min(draw(3), draw(3), draw(3)) : Math.min(draw(2), draw(2));
  renderer.setRenderTarget(null); rt.dispose();
  space.mesh.visible = false;
  return ms * PROBE_K * W * DPR * H * DPR / (w * h);
}

// ———————————————— The offer: too slow for the live version, here is the film ————————————————
// What they chose is kept, so the same device is not asked on every visit: 'film' and 'grid' open on the grid, 'live' plays and is never interrupted.
// To choose again: "Knock again" brings the offer back, and whoever took the live version has the film's button on the terminal
const WAY = 'bts-way';
let wayNow = null;
if (!qs.has('tier')) try { wayNow = localStorage.getItem(WAY); } catch (e) { /* storage blocked: they are asked each visit */ }
const way = () => wayNow;
function choose(v) { wayNow = v; if (!qs.has('tier')) try { localStorage.setItem(WAY, v); } catch (e) { /* asked again next time */ } }
let halting = false;
const offer = createOffer(LANG, {
  film: () => { choose('film'); film.play(mode === 'intro' ? filmAt(elapsed(tIntro)) : 0, mode === 'intro' && !sndOn); },
  live: () => {
    choose('live'); tier = { ...tier, s: tier?.s ?? DPR, skip: false, slow: false }; offer.hide();
    if (mode === 'start') openTerminal();
    else if (mode === 'steady') replay();
    else { introSpeed = 1; stayAwake(true); resumeTimers(); last = performance.now(); wakeSound(); }
  },
  grid: () => {
    choose('grid'); offer.hide();
    if (mode === 'steady') { ui.inert = false; skipBtn.hidden = true; $('#again').focus({ preventScroll: true }); } else imgReady.then(() => { enterSteady(false); wakeSound(); });
  },
}, (c, w, h, talk) => roster(c, 0, 0, w, h, TEXT, talk, performance.now(), 0, w / 2), i => { term.talk = i; if (!offer.open) term.quiet = false; });
function putOffer() {
  halting = false; grip.down = grip.k = 0; keep?.hide(); ui.inert = true;
  if (mode === 'intro') { introSpeed = 0; stayAwake(false); pauseTimers(); if (ac && sndOn) ac.suspend().catch(() => {}); }
  if (mode === 'start') { term.quiet = true; drawTerm(); }
  offer.show(mode, film, term.top);
}
const wakeSound = () => { if (ac && sndOn && !document.hidden) ac.resume().catch(() => {}); };

function layout() {
  W = innerWidth; H = innerHeight;
  tiles = links.map((a, i) => {
    const r = a.getBoundingClientRect();
    return { i, x0: r.left - W / 2, y0: H / 2 - r.bottom, s: r.width, cx: r.left + r.width / 2 - W / 2, cy: H / 2 - (r.top + r.height / 2), lift: 0, doneAt: -1, count: 0, total: 0 };
  });
  const g = gridEl.getBoundingClientRect();
  gridC.x = g.left + g.width / 2 - W / 2; gridC.y = H / 2 - (g.top + g.height / 2);
  // ✻ sits 380 units behind the 3x3 grid; scaled to project right onto the grid center
  const kz = (D + 380) / D;
  SW.set(gridC.x * kz, gridC.y * kz, -380);
  starR0 = g.width * .84; ringR0 = .48 * Math.min(W, H);
  layoutSpace(SW, D, W, H, f => fitFov(f, .8));
  if (shardMat) shardMat.uniforms.uStarW.value.copy(SW);
  // After the burst, molten gold casts tiles radially: center first, then edges, corners last
  const dm = Math.max(...tiles.map(T => Math.hypot(T.cx - gridC.x, T.cy - gridC.y))) || 1;
  castT = tiles.map(T => T_BANG + .172 + .394 * Math.hypot(T.cx - gridC.x, T.cy - gridC.y) / dm
    + .034*(1+Math.sin(T.i*2.84)));
  castOrder = tiles.map((T, i) => i).sort((a, b) => castT[a] - castT[b]);
  castEnd = Math.max(...castT) + .88;
}

function rebuildGeometry() {
  N = shards.length; halos.setPieces(shards); wakes.setPieces(N);
  const panes = shards.findIndex(s => s.school);
  const count = panes < 0 ? N : panes, n = count * RES * 12;
  const pos = new Float32Array(n * 3), dst = new Float32Array(n * 3), ns = new Float32Array(n * 3), nd = new Float32Array(n * 3);
  const uvs = new Float32Array(n * 2), uvd = new Float32Array(n * 2), ef = new Float32Array(n * 2), ids = new Float32Array(n), ckA = new Float32Array(n * 3);
  let ck = [0, 1, 1];
  let o = 0;
  for (let id = 0; id < count; id++) {
    const s = shards[id], A = s.srcR, B = s.dstR, T = s.tile >= 0 ? tiles[s.tile] : null;
    const put = (k, z, face, edge, nsx, nsy, nsz, ndx, ndy, ndz) => {
      const ax = k < 0 ? 0 : A[k][0], ay = k < 0 ? 0 : A[k][1], bx = k < 0 ? s.dcx || 0 : B[k][0], by = k < 0 ? 0 : B[k][1];
      const o3 = o * 3, o2 = o * 2;
      pos[o3] = ax; pos[o3 + 1] = ay; pos[o3 + 2] = z;
      dst[o3] = bx; dst[o3 + 1] = by; dst[o3 + 2] = z;
      ns[o3] = nsx; ns[o3 + 1] = nsy; ns[o3 + 2] = nsz;
      nd[o3] = ndx; nd[o3 + 1] = ndy; nd[o3 + 2] = ndz;
      uvs[o2] = (s.cx + ax + W / 2) / W; uvs[o2 + 1] = (s.cy + ay + H / 2) / H;
      // When the pane turns into the light the whole face is
      // reflected on its bevel, even if the knock split the original.
      if (s.guide) {
        const k=8.6/Math.max(s.inside,1);
        uvd[o2]=ax*k; uvd[o2+1]=ay*k;
      }
      if (T) {
        const u = (s.dx + bx - T.x0) / T.s, v = (s.dy + by - T.y0) / T.s, col = T.i % 3, row = (T.i / 3) | 0;
        uvd[o2] = (col + .006 + u * .988) / 3; uvd[o2 + 1] = (2 - row + .006 + v * .988) / 3;
      }
      ef[o2] = edge; ef[o2 + 1] = face; ids[o] = id; ckA.set(ck, o * 3); o++;
    };
    for (let k = 0; k < RES; k++) {
      const k2 = (k + 1) % RES;
      ck = s.crack && crackInfo ? crackEdge(s.cx + (A[k][0] + A[k2][0]) / 2, s.cy + (A[k][1] + A[k2][1]) / 2, A[k2][0] - A[k][0], A[k2][1] - A[k][1]) : [0, 1, 1];
      if (s.crack && crackInfo) s.cd = k ? Math.min(s.cd, ck[0]) : ck[0];
      put(-1, 0, 0, 1, 0, 0, 1, 0, 0, 1); put(k, 0, 0, 0, 0, 0, 1, 0, 0, 1); put(k2, 0, 0, 0, 0, 0, 1, 0, 0, 1);
      put(-1, -TH, 1, 1, 0, 0, -1, 0, 0, -1); put(k2, -TH, 1, 0, 0, 0, -1, 0, 0, -1); put(k, -TH, 1, 0, 0, 0, -1, 0, 0, -1);
      let ex = A[k2][0] - A[k][0], ey = A[k2][1] - A[k][1], el = Math.hypot(ex, ey) || 1;
      const sx = ey / el, sy = -ex / el;
      ex = B[k2][0] - B[k][0]; ey = B[k2][1] - B[k][1]; el = Math.hypot(ex, ey) || 1;
      const dx = ey / el, dy = -ex / el;
      // Side faces carry their depth across the pane (0 front, 1 back) in the edge slot, for the glass-edge lines
      put(k, -TH, 2, 1, sx, sy, 0, dx, dy, 0); put(k2, -TH, 2, 1, sx, sy, 0, dx, dy, 0); put(k2, 0, 2, 0, sx, sy, 0, dx, dy, 0);
      put(k, -TH, 2, 1, sx, sy, 0, dx, dy, 0); put(k2, 0, 2, 0, sx, sy, 0, dx, dy, 0); put(k, 0, 2, 0, sx, sy, 0, dx, dy, 0);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aDstL', new THREE.BufferAttribute(dst, 3));
  g.setAttribute('aNS', new THREE.BufferAttribute(ns, 3));
  g.setAttribute('aND', new THREE.BufferAttribute(nd, 3));
  g.setAttribute('aUvS', new THREE.BufferAttribute(uvs, 2));
  g.setAttribute('aUvD', new THREE.BufferAttribute(uvd, 2));
  g.setAttribute('aEF', new THREE.BufferAttribute(ef, 2));
  g.setAttribute('aId', new THREE.BufferAttribute(ids, 1));
  g.setAttribute('aCK', new THREE.BufferAttribute(ckA, 3));
  shardMesh.geometry.dispose(); shardMesh.geometry = g;
  stateArr = new Float32Array(Math.max(N, 1) * 20);
  stateTex.dispose();
  stateTex = new THREE.DataTexture(stateArr, Math.max(N, 1), 5, THREE.RGBAFormat, THREE.FloatType);
  stateTex.minFilter = stateTex.magFilter = THREE.NearestFilter; stateTex.needsUpdate = true;
  shardMat.uniforms.uState.value = stateTex;
}
// One column per piece: pos+morph, quat, (texture, crack, gold seam, fog), (scale, heat, life or cooling, bird), (wag, phase, flap, half-length)
function writeState(i, px, py, pz, morph, q, f0, f1, f2, f3, sc = 1, heat = 0, cool = 0, bird = 0) {
  const a = stateArr;
  let o = i * 4; a[o] = px; a[o + 1] = py; a[o + 2] = pz; a[o + 3] = morph;
  o = (N + i) * 4; a[o] = q[0]; a[o + 1] = q[1]; a[o + 2] = q[2]; a[o + 3] = q[3];
  o = (2 * N + i) * 4; a[o] = f0; a[o + 1] = f1; a[o + 2] = f2; a[o + 3] = f3;
  o = (3 * N + i) * 4; a[o] = sc; a[o + 1] = heat; a[o + 2] = cool; a[o + 3] = bird;
}
function writeFx(i, swim, ph, flap, hl) { const o = (4 * N + i) * 4; stateArr[o] = swim; stateArr[o + 1] = ph; stateArr[o + 2] = flap; stateArr[o + 3] = hl; }
const randAxis = rng => { const u = rng() * 2 - 1, th = rng() * TAU, s = Math.sqrt(1 - u * u); return [s * Math.cos(th), s * Math.sin(th), u]; };

function buildIntro(P) {
  const rng = mulberry32(introSeed);
  const fr = fracture(P, rng);
  crackInfo = { P, spk: fr.spk, radii: fr.radii, main: [1, 7, 12], R: Math.max(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => Math.hypot(a * W / 2 - P[0], b * H / 2 - P[1]))) };
  shards = fr.map(poly => {
    const [a, cx, cy] = areaC(poly), ax = randAxis(rng), srcR = resample(poly, cx, cy, RES);
    const dist = Math.hypot(cx - P[0], cy - P[1]), near = Math.exp(-dist / 240);
    return {
      cx, cy, area: Math.abs(a), srcR, dstR: srcR, tile: -1, dx: cx, dy: cy, cd: 0, crack: true, cl: .4 + .6 * Math.exp(-dist / 360),
      jx: (rng() - .5) * 4 * (.3 + near), jy: (rng() - .5) * 4 * (.3 + near), jz: -rng() * 5 * near, tilt: (rng() - .5) * .07,
      ax: ax[0], ay: ax[1], az: ax[2], r1: rng(), r2: rng(), r3: rng(), r4: rng(),
      vx: 0, vy: 0, vz: 0, w: 0, bs: 9,
    };
  });
  // Match the three faces to separate panes. A knock directly on a face
  // leaves tiny slivers, so carry its reflection on the nearest substantial piece.
  const ids = term.centers.map(([x,y],j) => {
    const score = s => Math.hypot(s.cx+W/2-x,H/2-s.cy-y) + 52000/(500+s.area);
    const pane=shards.reduce((best,s)=>s.guide || best && score(best)<=score(s)?best:s,null);
    pane.guide=j+1;
    shardMat.uniforms.uFaces.value[j].set(x/W,1-y/H,term.unit/W,term.unit/H);
    pane.inside=Math.min(...pane.srcR.map(([x,y],i)=>{
      const [x1,y1]=pane.srcR[(i+1)%RES];
      return Math.abs(x*y1-y*x1)/Math.max(.01,Math.hypot(x-x1,y-y1));
    }));
    return shards.indexOf(pane);
  });
  shardMat.uniforms.uGuides.value.fromArray(ids);
  // Sea: assign fish/bird sizes to shards, plus a school of small fish swimming in from the dark
  const school = planSea(shards, rng, P, W, H, W < 700 ? 700 : 1300);
  const outl = (pts, k) => pts.map(([x, y]) => [x * k, y * k]);
  shards.forEach(s => { s.dstR = outl(FISH, s.hl); s.dcx = FISH_CX * s.hl; });
  shards = shards.concat(school);
  following=planPassage(shards);
  leadS = shards.find(s => s.lead) || null;
  flock.seat(shards.length);
  lastFold = Math.max(...shards.map(s => s.ft)) + .7;
  aimBurst(P, freezeAt >= 0);
  planSky(shards, mulberry32(5), SK.S0 - simAt(SK.S0));
  planSkim(mulberry32(9));
  buildDrops(rng);
  rebuildGeometry();
}
// Shards explode outward from the second knock point; camera orbits to the opposite side
// full = false on the first knock of a live run: the drop, gust and bubble plans all hang on the second knock and are made again
// on release before anything uses them, so the first knock skips them and the crack lands sooner
function aimBurst(P, full = true) {
  sea.U.uStrike.value.set(P[0],P[1]);
  shards.forEach(s => {
    if (s.school) return;
    const dist = Math.hypot(s.cx - P[0], s.cy - P[1]), near = Math.exp(-dist / 240), dl = dist || 1;
    // Fissures shed adjacent splinters in fans. The broad panes pivot
    // slowly while small fragments roll in the forward current.
    const a = Math.atan2(s.cy-P[1],s.cx-P[0]);
    const fan = .26*Math.cos(3*a+.3)+.17*Math.sin(5*a-.72)+.08*Math.sin(9*a+dist*.028);
    const heft = Math.min(1, Math.sqrt(s.area)/78);
    const sp = (126+510*near+225*s.r1)*(1+fan)*(1.08-.27*heft);
    const angle = a+.16*Math.cos(a*4)+(.52*s.r2-.26)*(1-heft);
    s.vx = Math.cos(angle)*sp;
    s.vy = Math.sin(angle)*sp+40*s.r2;
    s.vz = -(240 + 720 * near) * (.7 + .6 * s.r3);
    s.w = (1.4 + 7 * near + s.r4 * 2.6) * (s.r2 < .5 ? -1 : 1);
    s.w *= 1.16-.59*heft;
    s.bs = T_BURST + dist / 5100 + .026*heft+.022*s.r3;
  });
  orbit.yaw = (P[0] > 0 ? -1 : 1) * .82;
  orbit.ax = (P[0] + SW.x) / 2; orbit.ay = (P[1] + SW.y) / 2; orbit.az = -170;
  // Hero piece: the biggest shard on the assistant's last line, parked 300 ahead of where the orbit is at 1.35 s, a little to the side
  // Planned again on release (the line is typed by then): drop the mark left by the first plan, so only one piece is the hero
  shards.forEach(s => { if (s.hero) s.hero = null; });
  const L = term.reL || [16, W * .6, 150], ly = H / 2 - L[2], cand = shards.filter(s => !s.school && Math.abs(s.cy - ly) < 45 && s.cx > L[0] - W / 2 - 20 && s.cx < L[1] - W / 2 + 20);
  const hero = cand.reduce((b, s) => (!b || s.area > b.area ? s : b), null);
  if (hero) {
    const [cp, cl] = orbitPose(1.35), f = nrm3([cl[0] - cp[0], cl[1] - cp[1], cl[2] - cp[2]]), sd = nrm3([f[2], 0, -f[0]]);
    hero.hero = [cp[0] + f[0] * 300 + sd[0] * 45, cp[1] + f[1] * 300 - 35, cp[2] + f[2] * 300 + sd[2] * 45];
  }
  // Dive trajectory and bubbles follow this knock position
  planCam(P);
  if (full) { planDrop(mulberry32(13)); planGust(mulberry32(17)); }
  planBreach();
  if (full) sea.setBubbles(buildBubbles(shards.filter(s => !s.school), P, simAt, mulberry32(3), shards, dropTrail()));
}
// Molten gold drops (also sparks): 1–2 per bird, placed near its spot on ✻. They ignite as the bird burns, warp with ✻, and hover before the black hole;
// as ✻ falls toward the black hole it is stretched toward the hole, reddens and freezes at the top of the shadow (heart blinks with the cursor); after the burst each drop flies to a tile
const camBase = { p: null, q: null, fov: 48 }, camP = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), fov: 40 }, SF = newFrame(), sp3 = [0, 0, 0];
function buildDrops(rng) {
  const birds = shards.filter(s => s.sk), MD = W < 700 ? 1000 : 1500;
  for (let i = birds.length - 1; i > 0; i--) { const j = (rng() * (i + 1)) | 0; [birds[i], birds[j]] = [birds[j], birds[i]]; }
  birds.forEach(s => { s.sk.tig = igniteTime(s.sk, rng()); });
  drops = [];
  for (let i = 0; i < MD && birds.length; i++) {
    const k = birds[i % birds.length].sk, u = Math.min(.95, Math.max(.06, k.u + (rng() - .5) * .035)), core = u < .27;
    const vs = Math.min(1, Math.max(0, (.95 - u) / .68 + .06 * (rng() - .5)));
    drops.push({ sk: { k: k.k, u, v: k.v + (rng() - .5) * .22, dz: k.dz + (rng() - .5) * 30, ph: k.ph }, tig: k.tig + .04 * rng(), core, keep: core && rng() < .2,
      // st/tq/jy/ja are unused since the horizon freeze (kept so the rng sequence, and so the burst targets, stay identical); jr doubles as each spark's tidal lag
      st: k.k, tq: SPU.FALL0 + FALL_S * (.03 + .5 * vs), tp: 0, jr: (rng() - .5) * .18, jy: (rng() - .5) * .05, ja: (rng() - .5) * .025,
      r: ringR0 * (.04 + .015 * rng()), tx: 0, ty: 0, ta: 0 });
  }
  drops.forEach((d, i) => {
    const T = tiles[i % 9];
    d.tx = T.x0 + T.s * (.1 + .8 * rng()); d.ty = T.y0 + T.s * (.1 + .8 * rng()); d.ta = castT[T.i] - .02 - .07 * rng();
  });
  // Every third drop lands right on one glass piece of its tile at the moment that piece goes white-hot (castT + its ring delay, as in startCast),
  // and lingers a moment there, so the gold is seen to make the glass. Pieces come from the same seeded layout the cast builds; the rng above is untouched
  const tg = makeTargets(mulberry32(7)), byTile = tiles.map(T => tg.filter(q => q.tile === T.i));
  drops.forEach((d, i) => {
    if (i % 3) return;
    const T = tiles[i % 9], P = byTile[T.i], q = P[((i / 9) | 0) % P.length];
    d.tx = q.cx; d.ty = q.cy; d.ta = castT[T.i] + .07 * Math.hypot(q.cx - T.cx, q.cy - T.cy) / (T.s * .7) - .015; d.hold = 1;
  });
  // Thrown, not dealt out: they come down round the pieces rather than each on its middle (which flew them out in rows of three), a few heavy gouts and a lot of spatter, some early, some late
  const fr = mulberry32(23);
  drops.forEach(d => { const T = tiles.find(T => d.tx >= T.x0 && d.tx <= T.x0 + T.s && d.ty >= T.y0 && d.ty <= T.y0 + T.s) || tiles[4], a = fr() * 6.283, w = T.s * .20 * Math.sqrt(fr());
    d.tx += Math.cos(a) * w; d.ty += Math.sin(a) * w; d.gout = .52 + .5 * fr() + 1.75 * fr() ** 7; d.late = (fr() - .6) * .15; d.sway = (fr() - .5) * .5; });
  const n = drops.length, g = new THREE.BufferGeometry();
  // Assign some of the travelling sparks to the lit cells of the opening
  // terminal. The remaining strands stay caught in the tidal field.
  const homes = new Float32Array(n*3);
  let j=0;
  sprites.forEach((rows,voice)=>rows.forEach((line,row)=>{
    for(let col=0;col<line.length;col++) {
      const x=col-6.5, y=4-row;
      if (line[col]!== '#' || (Math.abs(Math.abs(x)-(voice?2:3))<1 &&
          Math.abs(y-(voice ? .5 : 1.5))<1)) continue;
      homes.set([x,y,voice+1],j*3);
      j++;
    }
  }));
  g.setAttribute('aHome',new THREE.BufferAttribute(homes,3));
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('aHeat', new THREE.BufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('aFling', new THREE.BufferAttribute(new Float32Array(n * 2), 2).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('aVoice', new THREE.BufferAttribute(Float32Array.from(drops,(_,i)=>i<birds.length ? birds[i].guide||0 : 0),1));
  g.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage));
  liqPts.geometry.dispose(); liqPts.geometry = sparkPts.geometry = g;
}
// Frozen at the horizon: ✻ keeps its shape while the hole pulls it. Tidal stretch runs on scene time, so it slows and stops with it:
// the petals facing the hole draw out into dotted gold strings (each spark's own lag spreads a petal into a strand), the far side stretches a little, the sides pinch in.
// Redshift creeps in from the petal tips toward the heart and the light dims to about 60%; the heart gives one last beat just before time stops
const TID0 = .17, TID1 = tauAt(SPU.FREEZE) - SPU.FALL0, rh = [0, 0, 0];
const tidalK = tau => smooth01((tau - SPU.FALL0 - TID0) / (TID1 - TID0));
const redK = t => smooth01((t - SPU.FALL0 - .3) / (SPU.FREEZE - SPU.FALL0 - .3));
const beatK = t => { const e = (t - SPU.FREEZE + .14) / .14; return e <= 0 || e >= 1 ? 0 : Math.sin(Math.PI * e) ** 2; };
// While awaiting the third knock, the cursor and the remaining speck of ✻ blink in sync (same cadence as the opening terminal cursor)
const cursorOn = () => Math.floor(performance.now() / 530) % 2 === 0;
function updateDrops(t) {
  sparkOn = drops.length > 0 && t >= SPU.IGN0 - .3 && t < T_BANG;
  liqOn = drops.length > 0 && t >= T_BANG && t < castEnd;
  if (!sparkOn && !liqOn) return;
  const g = liqPts.geometry, P3 = g.attributes.position.array, SZ = g.attributes.aSize.array, HT = g.attributes.aHeat.array, FL = g.attributes.aFling.array, GL = g.attributes.aGlow.array;
  if (sparkOn) { starFrame(t, camBase, camP, SF); space.star = starAt.set(SF.cs[0], SF.cs[1], SF.cs[2]); space.sparkMat.uniforms.uSig.value = Math.pow(SF.sigH, .75); }
  const tau = tauAt(t);
  // Black hole shadow: occlude sparks behind it
  const cx = camP.pos.x, cy = camP.pos.y, cz = camP.pos.z, bx = SW.x - cx, by = SW.y - cy, bz = SW.z - cz, bd = Math.hypot(bx, by, bz);
  const cosS = t >= SPU.STOP ? Math.cos(shadowAng(bd / BH.m)) : 2;
  const bl = t >= SPU.FREEZE && !knock3 && freezeAt < 0 ? (cursorOn() ? 1 : .08) : 1;
  // The blinking heart grows as ✻ comes to a halt, so the wait has one clear point to knock on
  const wk = smooth01((t - SPU.FREEZE + .25) / .25);
  // Pull direction: from ✻'s heart toward the hole, flattened onto the screen plane
  const fall = sparkOn && t > SPU.FALL0, tk = fall ? tidalK(tau) : 0, rk = fall ? redK(t) : 0, bk = fall ? beatK(t) : 0;
  if (fall) {
    let hx = SW.x - SF.cc[0], hy = SW.y - SF.cc[1], hz = SW.z - SF.cc[2];
    const dz = hx * SF.ez[0] + hy * SF.ez[1] + hz * SF.ez[2];
    hx -= dz * SF.ez[0]; hy -= dz * SF.ez[1]; hz -= dz * SF.ez[2];
    const hl = Math.hypot(hx, hy, hz) || 1;
    rh[0] = hx / hl; rh[1] = hy / hl; rh[2] = hz / hl;
  }
  for (let i = 0; i < drops.length; i++) {
    const d = drops[i];
    let size = 0, heat = 0, glow = 0, sm = 1;
    if (t < T_BANG) {
      sparkPt(d.sk, t, SF, sp3);
      // ...and its few sparks draw together into one dot at ✻'s heart
      if (d.core && d.keep && wk > 0) for (let k = 0; k < 3; k++) sp3[k] += (SF.cc[k] - sp3[k]) * .9 * wk;
      glow = smooth01((t - d.tig + .06) / .14);
      if (fall) {
        // Heart: a few overlapping sparks become the red dot that blinks with the cursor; the rest of the heart stays lit and beats once
        if (d.core) { glow *= 1-.96*smooth01((t-22.23)/.22); glow *= d.keep ? (1 + .5 * SF.pf + 1.2 * bk) * bl : (1 - .4 * rk) * (1 + .8 * bk); heat = d.keep ? rk : .5 * rk; sm = d.keep ? (1 + .4 * SF.pf) * (1 + .5 * wk) : 1; }
        else {
          const rx = sp3[0] - SF.cc[0], ry = sp3[1] - SF.cc[1], rz = sp3[2] - SF.cc[2], rl = Math.hypot(rx, ry, rz) || 1;
          const sr = rx * rh[0] + ry * rh[1] + rz * rh[2], c = sr / rl, lag = .5 + d.jr / .18;
          // Toward the hole: up to ~2.3x longer, spread by each spark's lag into a strand; away side +12%; sides pinch 20%
          const ds = sr * tk * (c > 0 ? .75 * c * Math.sqrt(c) * (1 + .7 * lag) : .12), pq = .2 * tk;
          sp3[0] += rh[0] * ds - (rx - sr * rh[0]) * pq; sp3[1] += rh[1] * ds - (ry - sr * rh[1]) * pq; sp3[2] += rh[2] * ds - (rz - sr * rh[2]) * pq;
          // Redshift from the tips inward (outer sparks and the stretched strand redden first); light dims to ~60%
          const tip = smooth01((d.sk.u - .95 + 1.1 * rk) / .3);
          heat = Math.min(1, tip + .5 * tk * Math.max(0, c) * lag);
          glow *= (1 - .4 * rk) * (1 - .35 * tk * Math.max(0, c) * lag);
        }
      }
      if (glow > 0 && cosS < 1) {
        const vx = sp3[0] - cx, vy = sp3[1] - cy, vz = sp3[2] - cz, vd = Math.hypot(vx, vy, vz), along = (vx * bx + vy * by + vz * bz) / bd;
        if (along > bd) glow *= smooth01((cosS - along / vd) / (1 - cosS) * 4);
      }
    } else {
      // Burst: launch from ✻ along an arc into each drop's target tile
      const e = clamp01((t - T_BANG) / (d.ta - T_BANG) - d.late * Math.sin(Math.PI * clamp01((t - T_BANG) / (d.ta - T_BANG)))), ee = 1 - Math.pow(1 - e, 1.6);
      const travel=ee*(.58+.42*smooth01((t-d.ta)/.385));
      const curl=(.11+d.sway*.32)*Math.sin(Math.PI*travel)*(1.+d.jr*4.);
      sp3[0]=SW.x+(d.tx-SW.x)*travel-(d.ty-SW.y)*curl;
      sp3[1]=SW.y+(d.ty-SW.y)*travel+(d.tx-SW.x)*curl;
      sp3[2]=SW.z*(1-ee)+D*.18*ee*(1-smooth01((t-d.ta)/.385))+D*(.16+1.2*d.jr)*Math.sin(Math.PI*ee);
      size = d.r * .36 * d.gout * smooth01((t - T_BANG) / .057) * (1 - smooth01((t - d.ta) / (d.hold ? .16 : .06)));
      heat = .98 - .30 * e;
      { const ux = d.tx - SW.x + (d.ty - SW.y) * -curl * 2.2 * (.5 - travel), uy = d.ty - SW.y + (d.tx - SW.x) * curl * 2.2 * (.5 - travel), ul = Math.hypot(ux, uy) || 1, pull = (2.6 * (1 - e) ** .8 + .25) * Math.min(1, .5 + d.gout * .4); FL[i * 2] = ux / ul * pull; FL[i * 2 + 1] = uy / ul * pull; }
    }
    P3[i * 3] = sp3[0]; P3[i * 3 + 1] = sp3[1]; P3[i * 3 + 2] = sp3[2]; SZ[i] = t < T_BANG ? sm : size * 3.1; HT[i] = heat; GL[i] = glow;
  }
  g.attributes.position.needsUpdate = g.attributes.aSize.needsUpdate = g.attributes.aHeat.needsUpdate = g.attributes.aFling.needsUpdate = g.attributes.aGlow.needsUpdate = true;
}
const sk = [0, 0, 0, 0, 0, 0, 0], po = {};
const SPK0 = { k: 0, u: 0, v: 0, dz: 0, ph: 0 }, spkO = [0, 0, 0, 0, 0, 0], v3b = new THREE.Vector3();
const hp = [0, 0, 0], v3s = [0, 0, 0], hq = [0, 0, 0, 1], fp0 = [0, 0, 0], fp1 = [0, 0, 0], DCAM = [.05, .35, .935];
// Shard on its sinking path, herded into the cluster ahead of the camera; sinking slows to a hover from 4.3 s (hangT). Returns orientation
// Bullet-time crown: the burst only opens a short way, so the broken screen stays in the portrait frame as a crown round the hole
// while time hangs; it springs back out to its old path as the camera dives through the hole (gone by 2.6, so the sea is as before)
const crownK = t => smooth01((t - .5) / .3) * (1 - smooth01((t - 1.75) / .85));
// Fall in together (2.0–3.5): the dozen biggest panes (the text piece among them) don't fly off as the lens dives through the hole.
// They drop alongside it into the water, sink with it trailing bubbles off their edges, catch the light shafts as they turn,
// the text piece swings face-on once more (~2.8), then they slide into their places in the hovering cluster. Same position and
// velocity as the old path at both ends, so nothing before 2.0 or from 3.5 on moves
const DROP = [2.0, 3.5];
let drops11 = [];
// Camera position, forward, right and up at time t (same path the render uses)
const camAt = t => {
  const [p, l] = t < ST.DIVE ? orbitPose(t) : seaCam(t, orbitPose(ST.DIVE)), f = nrm3([l[0] - p[0], l[1] - p[1], l[2] - p[2]]);
  const r = nrm3([-f[2], 0, f[0]]), u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  return [p, f, r, u];
};
function planDrop(rng) {
  // Planned again on release: clear the first plan's drops, or pieces it picked but this one doesn't would still fall as drops
  drops11.forEach(s => { s.drop = null; });
  drops11 = [];
  const pool = shards.filter(s => !s.school).sort((a, b) => b.area - a.area), hero = pool.find(s => s.hero);
  const pick = pool.filter(s=>s.guide).concat(pool.filter(s=>!s.guide)).slice(0,12);
  if (hero && !pick.includes(hero)) pick[11] = hero;
  const o = [0, 0, 0];
  pick.forEach((s, j) => {
    const base = t => { shardAt(s, t, o, simAt(t)); return o.slice(); };
    const a = rng(), b = rng(), c = rng(), d = rng(), side = j % 2 ? 1 : -1, isH = s === hero;
    const b0 = base(DROP[0]), b0n = base(DROP[0] + .02), b1 = base(DROP[1]), b1p = base(DROP[1] - .02);
    const t1 = 2.28 + .06 * a, [c1, f1, r1, u1] = camAt(t1), d1 = 150 + 140 * b, l1 = side * (80 + 150 * c), h1 = (d - .5) * 160;
    const p1 = [0, 1, 2].map(k => c1[k] + f1[k] * d1 + r1[k] * l1 + u1[k] * h1);
    const t2 = s.guide ? 2.84 + .052*(s.guide-2) : isH ? 2.8 : 2.62 + .3 * a, [c2, f2, r2, u2] = camAt(t2);
    const d2 = isH ? 190 : 230 + 220 * b, l2 = isH ? 0 : side * (40 + 170 * c), h2 = isH ? 10 : (d - .5) * 300;
    const p2 = [0, 1, 2].map(k => c2[k] + f2[k] * d2 + r2[k] * l2 + u2[k] * h2);
    if (s.guide) {
      const side=s.guide===1 ? 0 : s.guide===2 ? -1 : 1, distance=244+Math.sqrt(s.area)*1.21;
      for(let k=0;k<3;k++) p2[k]=c2[k]+distance*(f2[k]+side*.099*r2[k]+(.036-.255*side)*u2[k]);
    }
    else {
      const sign=j%2?1:-1;
      for(let k=0;k<3;k++) p2[k]+=r2[k]*sign*145+f2[k]*90;
    }
    const ts = [DROP[0], t1, t2, DROP[1]], ps = [b0, p1, p2, b1];
    const ms = [b0n.map((v, k) => (v - b0[k]) / .02), null, null, b1.map((v, k) => (v - b1p[k]) / .02)];
    for (let i = 1; i < 3; i++) ms[i] = [0, 1, 2].map(k => (ps[i + 1][k] - ps[i - 1][k]) / (ts[i + 1] - ts[i - 1]));
    s.drop = { ts, ps, ms, hero: isH || s.guide, gl: 2.5 + .7 * ((j * .618) % 1) };
    if (isH || s.guide) s.drop.face = headQ(r2, u2, 0);
    drops11.push(s);
  });
}
function dropAt(k, t, out) {
  let j = 0;
  while (j < 2 && t > k.ts[j + 1]) j++;
  const h = k.ts[j + 1] - k.ts[j], u = Math.min(1, Math.max(0, (t - k.ts[j]) / h)), u2 = u * u, u3 = u2 * u;
  const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = 3 * u2 - 2 * u3, h11 = u3 - u2;
  const a = k.ps[j], b = k.ps[j + 1], ma = k.ms[j], mb = k.ms[j + 1];
  for (let c = 0; c < 3; c++) out[c] = h00 * a[c] + h10 * h * ma[c] + h01 * b[c] + h11 * h * mb[c];
  return out;
}
// Bubble trails shed off the falling panes' edges (taken from the dive tunnel's budget, so the bubble count is unchanged)
function dropTrail() {
  const T = [], p = [0, 0, 0], sd = simAt(3) - 3;
  T.cut = simAt(3.45);
  drops11.forEach((s, j) => {
    const rr = Math.sqrt(s.area) * .45;
    for (let i = 0; i < 46; i++) {
      const t = 2.4 + .85 * i / 46 + .01 * ((i * 7 + j * 3) % 5);
      dropAt(s.drop, t, p);
      const a = (i * 2.399 + j) % (Math.PI * 2);
      T.push([p[0] + Math.cos(a) * rr, p[1] + Math.sin(a) * rr * .6, p[2] + Math.sin(a * 1.7) * rr * .3, t + sd]);
    }
  });
  return T;
}
function shardAt(s, t, out, sim = simT) {
  const ck = smooth01((t - s.cd) / .07);
  sinkAt(s, sim - (t - hangT(t)), SIM_DIVE, sk);
  // Water catches small splinters first and turns them sideways.
  // The large panes carry their momentum through the same eddy.
  if (t>.47 && t<2.31 && !s.guide && !s.hero) {
    const lift=smooth01((t-.47)/.54)*(1-smooth01((t-1.68)/.63));
    const spin=lift*(.22+.78/(1+s.area/680));
    const phase=3.7*t+5.3*s.r2+.008*s.cx;
    sk[0]+=spin*(76*Math.sin(phase)-.28*sk[0]);
    sk[1]+=spin*(52*Math.cos(phase)-.16*sk[1]);
    sk[2]+=spin*83*Math.cos(.82*phase);
    sk[3]+=spin*(.92*Math.sin(phase)+.53*Math.sin(3.2*t+s.fp));
  }
  const cr = crownK(t);
  if (cr > 0) { sk[0] *= 1 - .62 * cr; sk[1] *= 1 - .62 * cr; sk[2] *= 1 - .35 * cr; }
  let px = s.cx + s.jx * ck + sk[0], py = s.cy + s.jy * ck + sk[1], pz = s.jz * ck + sk[2];
  const pull = .88 * smooth01(sk[5] / 1.8);
  if (pull > 0) { const C = cloudAt(t); px += (C[0] + s.ox - px) * pull; py += (C[1] + s.oy - s.vt * .5 * sk[5] - py) * pull; pz += (C[2] + s.oz - pz) * pull; }
  // The piece carrying the assistant's last line drifts out of the crown and hangs just off the orbit, so the camera sweeps right past it
  if (s.hero) {
    const h = smooth01((t - .55) / .75) * (1 - smooth01((t - 1.72) / .6)), H = s.hero;
    px += (H[0] - px) * h; py += (H[1] - py) * h; pz += (H[2] - pz) * h;
  }
  out[0] = px + sk[6]; out[1] = py; out[2] = pz;
  // The three panes roll into the light at different depths before the dart.
  if (s.guide && t > 2.86 && t < GUST[0]) {
    const [eye, forward, right, up] = camAt(t);
    const w = smooth01((t - 2.86) / .52) * (1 - smooth01((t - 5.13) / .29));
    const side=s.guide===1 ? 0 : s.guide===2 ? 1 : -1;
    const returning=side===0 ? smooth01((t-4.66)/.43)*(1-smooth01((t-5.16)/.26)) : 0;
    const range = -48*returning+(side ? 363 : 309) + 19*Math.sin(t*3.1+s.guide)
      + 58*(1-smooth01((t-3.45)/.88));
    const drift = smooth01((t-3.1)/.54)*(1-smooth01((t-4.24)/.65));
    const run = 28*returning-44*returning*smooth01((t-4.89)/.3)+39*(t-4.85)+side*25 + drift*(side*35+26*Math.sin(4.8*t+s.guide));
    const rise = 24*returning+side*(W>H ? 76 : 107)+4+21*Math.sin(4*t+s.guide)+drift*16*Math.cos(t*5+s.guide);
    for (let k = 0; k < 3; k++)
      out[k] += w * (eye[k] + forward[k] * range + right[k] * run + up[k] * rise - out[k]);
    const tilt=.32*Math.sin(t*4+s.guide)+.78*Math.sin(t*4.86+s.guide*2.1)*drift+1.24*Math.sin(6*(t-3.13)+s.guide)*drift;
    const face=headQ(right.map((a,i)=>a+tilt*forward[i]+.12*side*up[i]),up,0);
    return qSlerp(qMul(qAxis(0,0,1,sk[4]),qAxis(s.ax,s.ay,s.az,s.tilt*ck+sk[3])),face,w);
  }
  return qMul(qAxis(0, 0, 1, sk[4]), qAxis(s.ax, s.ay, s.az, s.tilt * ck + sk[3]));
}
// Fish born from a shard: hovers where it folded, darts out from the cluster toward and past the camera with the others at 5.4 s,
// then curves away to its slot in the school (blend weight in po.j)
const dartT = s => ST.DART + .08 * (s.fo ?? s.ft - ST.FISH0);
function fishPos(s, t, out) {
  shardAt(s, Math.min(t, dartT(s)), out);
  s.hx = out[0]; s.hy = out[1];
  const x = t - dartT(s);
  if (x > 0) {
    // Burst open like a flower: outward across the frame, the nearest ones straight at the lens, grazing past it
    const c = cloudAt(t), rx = s.hx - c[0], ry = s.hy - c[1] + 110, r = Math.hypot(rx, ry) || 1, near = (s.fo ?? s.ft - ST.FISH0) < .12 ? 1 : 0;
    const d = nrm3(near ? [rx / r * .35 + DCAM[0], ry / r * .35 + DCAM[1], DCAM[2]] : [rx / r + DCAM[0] * .45, ry / r + DCAM[1] * .45, DCAM[2] * .45]);
    const v = (near ? 900 : 380) + 150 * ((s.sw * 2.9) % 1), L = v * (x < .25 ? x * x / .5 : x - .125);
    for (let k = 0; k < 3; k++) out[k] += d[k] * L;
  }
  pieceAt(s, t, po);
  const j = smooth01((t - ST.DART - .1) / 1.1);
  out[0] += (po.x - out[0]) * j; out[1] += (po.y - out[1]) * j; out[2] += (po.z - out[2]) * j;
  po.j = j;
  return out;
}
function fishAt(s, t, out, q) {
  // Once fully in the school (blend 1 at both samples) position and heading are the school's alone: skip the shard and dart paths
  if (t >= ST.DART + 1.2) {
    pieceAt(s, t, po); po.j = 1;
    out[0] = po.x; out[1] = po.y; out[2] = po.z; q[0] = po.q[0]; q[1] = po.q[1]; q[2] = po.q[2]; q[3] = po.q[3];
    return out;
  }
  fishPos(s, t + .02, fp1); fishPos(s, t, out);
  const j = po.j, qo = po.q;
  // While hovering, fish lie across the cluster (circling it); from the dart they follow their own velocity
  const c = cloudAt(t), rx = out[0] - c[0], ry = out[1] - c[1] + 110, tg = nrm3([-ry, rx, 0]);
  const vel = [fp1[0] - out[0], fp1[1] - out[1], fp1[2] - out[2]], k = smooth01((t - dartT(s) + .05) / .2);
  const vn = Math.hypot(...vel) > 1e-3 ? nrm3(vel) : tg;
  const dir = [tg[0] + (vn[0] - tg[0]) * k, tg[1] + (vn[1] - tg[1]) * k, tg[2] + (vn[2] - tg[2]) * k];
  const qa = headQ(Math.hypot(...dir) > 1e-3 ? dir : tg, [0, 1, 0], 0), qq = qSlerp(qa, qo, j);
  let heading = qq;
  if (s.guide && t < GUST[0]) {
    const [,forward,right,up] = camAt(t);
    const glance = s.guide===1 ? smooth01((t-4.69)/.23)*(1-smooth01((t-4.99)/.23)) : .21*Math.sin(t*5+s.guide);
    const yaw=.16-1.36*glance;
    const side=right.map((x,i)=>Math.cos(yaw)*x+(.18-.14*(s.guide-1)-.19*glance)*up[i]+Math.sin(yaw)*forward[i]);
    heading = qSlerp(qq, headQ(side,up,0), 1 - smooth01((t - 5.13) / .29));
  }
  q[0] = heading[0]; q[1] = heading[1]; q[2] = heading[2]; q[3] = heading[3];
  return out;
}
const nrm3 = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
// Light catching the glass while it sinks: faces flash as they tumble into the sun's reflection toward the camera,
// then one band of light sweeps across the hovering cluster (4.3–5.0 s)
const SEA_L = nrm3([.15, .35, -1]);
const BEAM_L = nrm3([SUNW.x / SUNW.y * .35, 1, SUNW.z / SUNW.y * .35]);
function flashAt(s, t, p, q) {
  if (s.drop && t > 2.45 && t < 3.35) {
    // Falling panes catch the light shafts as they turn, one after another
    const n2 = [2 * (q[0] * q[2] + q[3] * q[1]), 2 * (q[1] * q[2] - q[3] * q[0]), 1 - 2 * (q[0] * q[0] + q[1] * q[1])], cp = camera.position;
    const V = nrm3([cp.x - p[0], cp.y - p[1], cp.z - p[2]]), h = nrm3([SUNW.x + V[0], SUNW.y + V[1], SUNW.z + V[2]]);
    const g = Math.pow(Math.abs(n2[0] * h[0] + n2[1] * h[1] + n2[2] * h[2]), 10), w = Math.exp(-Math.pow((t - s.drop.gl) / .16, 2));
    return (1.9 * w + .25) * g * smooth01((t - 2.45) / .1) * (1 - smooth01((t - 3.15) / .2));
  }
  if (t < .7 || (t > 1.95 && t < 3.3) || t > 5.4) return 0;
  const nx = 2 * (q[0] * q[2] + q[3] * q[1]), ny = 2 * (q[1] * q[2] - q[3] * q[0]), nz = 1 - 2 * (q[0] * q[0] + q[1] * q[1]);
  const cp = camera.position, V = nrm3([cp.x - p[0], cp.y - p[1], cp.z - p[2]]);
  if (t < 2) {
    // Bullet time: sea light through the hole catches each pane in turn as the camera sweeps round the crown
    const h = nrm3([SEA_L[0] + V[0], SEA_L[1] + V[1], SEA_L[2] + V[2]]);
    return 0.64 * Math.pow(Math.abs(nx * h[0] + ny * h[1] + nz * h[2]), 30) * smooth01((t - .75) / .15) * (1 - smooth01((t - 1.7) / .2));
  }
  const _ = V, h = nrm3([SUNW.x + V[0], SUNW.y + V[1], SUNW.z + V[2]]);
  const g = Math.pow(Math.abs(nx * h[0] + ny * h[1] + nz * h[2]), 24) * smooth01((t - 3.35) / .25) * (1 - smooth01((t - 4.35) / .3));
  const c = cloudAt(t), u = (p[0] - c[0]) * .5 - (p[1] - c[1] + 110) * .87, sc = -520 + 1040 * smooth01((t - 4.28) / .7);
  const b = Math.exp(-Math.pow((u - sc) / 85, 2)) * smooth01((t - 4.25) / .1) * (1 - smooth01((t - 4.95) / .1));
  return 1.6 * g + .75 * b;
}
// Skim: after the slow-mo breach the new birds don't hang in the sun. From 10.88 they peel off the top of the column one by one like a fountain
// (highest first), each arcing out and down to the water, rush the lens along the sun path, 11.55–11.8 pull up and sweep past both sides
// and over it, then roll back into the flock like a wave, exactly where it is at 12.35 (same position and velocity at both ends, so nothing
// before a bird's own peel-off or from 12.35 on moves). Paths wobble a little, and birds bank into every turn
const SKIM = [10.88, 12.35];
let skimmers = [], following = [];
const skA = {}, skB = {};
function basePos(s, t, o) {
  if (t >= SK.S0) { skyBirdAt(s, t, o); o.y += riseAt(t) * 1.12; } else pieceAt(s, t, o);
  return [o.x, o.y, o.z];
}
function planSkim(rng) {
  skimmers = [];
  const cam = t => { const [p, l] = seaCam(t, null, true); const f = nrm3([l[0] - p[0], 0, l[2] - p[2]]); return [p, f, [-f[2], 0, f[0]]]; };
  const cand = [];
  shards.forEach((s, i) => {
    if (s.stay || !s.sk) return;
    const r = [rng(), rng(), rng(), rng(), rng(), rng(), rng(), rng()];
    if (basePos(s, 11.0, skA)[1] < YS + 30) return;   // Still in the water: leave it on its own path
    cand.push({ s, i, r, h: basePos(s, 10.92, skA)[1] });
  });
  cand.sort((x, y) => y.h - x.h);
  const [origin, , rgt] = cam(11.6);
  cand.forEach(({ s, i, r }, n) => {
    const [r1, r2, r3, r4, r5, r6, r7, r8] = r;
    const t0 = SKIM[0] + .3 * n / Math.max(1, cand.length - 1) + .03 * r7;
    const b0 = basePos(s, t0, skA), b0n = basePos(s, t0 + .02, skB), v0 = b0n.map((v, c) => (v - b0[c]) / .02);
    const b1 = basePos(s, SKIM[1], skA), b1p = basePos(s, SKIM[1] - .02, skB);
    // Neighbours peel toward their own side of the column. Only a few
    // pass within a wingspan; the rest roll away along deeper arcs.
    const side = (b0[0]-origin[0])*rgt[0]+(b0[2]-origin[2])*rgt[2]+(r1-.5)*190 < 0 ? -1 : 1;
    // A few birds sweep close. The rest follow deeper lanes behind
    // them, with the outer group turning farther downwind.
    const depth = Math.sqrt(r3), outer = smooth01((depth-.12)/.82);
    const reach = side < 0 ? .92 : 1.09;
    // Out over the side of the column and over the top of its arc
    const tc = t0 + .14, [, , rc] = cam(tc), ko = side * (45 + 80 * r8);
    const pc = [b0[0] + v0[0] * .1 + rc[0] * ko, b0[1] + v0[1] * .1 + 35 + 45 * r5, b0[2] + v0[2] * .1 + rc[2] * ko];
    const ta = t0 + .3 + .12 * r2, [ca, fa, ra] = cam(ta), da = 400 + 775 * depth, la = side * (69 + (234 + 262*outer)*r4) * reach;
    const pa = [ca[0] + fa[0] * da + ra[0] * la, Math.max(YS + 41 + (60+170*depth)*r5*r5 + 51*r8, ca[1] - 110 + 150 * r5), ca[2] + fa[2] * da + ra[2] * la];
    const tb = Math.max(11.49 + .21*r6 + .13*outer, ta + .20), [cb, fb, rb] = cam(tb), db = 318 + 849*depth + 3.1*Math.max(0,s.hl-26) - (s.lead ? 136 : 0), lb = side * (61 + 79*outer + (285 + 482*outer)*r4) * reach;
    const pb = [cb[0] + fb[0] * db + rb[0] * lb, cb[1] + 32 + (170 + 217*outer) * r5 * r5 + 46*Math.sin(5*r4+side), cb[2] + fb[2] * db + rb[2] * lb];
    const clearance=16+.87*s.hl+16*r7+49*depth*r5;
    pb[1]=Math.max(pb[1],YS+clearance+33*r6+82*r2*r2);
    const ts = [t0, tc, ta, tb, SKIM[1]], ps = [b0, pc, pa, pb, b1];
    const ms = [v0, null, null, null, b1.map((v, c) => (v - b1p[c]) / .02)];
    for (let j = 1; j < 4; j++) ms[j] = [0, 1, 2].map(c => (ps[j + 1][c] - ps[j - 1][c]) / (ts[j + 1] - ts[j - 1]));
    // Wobble (lateral, vertical), its speed and phase; where the bird sits across the flock for the regrouping wave
    const wa = 12 + 26 * r7, ww = 6 + 5 * r8, wp = 6.28 * r6, lat = b1[0] * rgt[0] + b1[2] * rgt[2];
    skimmers.push({ i, clearance, ts, ps, ms, wa, ww, wp, lat, rgt, tb, flare: .22+.63*r8, side });
  });
}
function skimAt(k, t, out) {
  let j = 0;
  while (j < k.ts.length - 2 && t > k.ts[j + 1]) j++;
  const h = k.ts[j + 1] - k.ts[j], u = Math.min(1, Math.max(0, (t - k.ts[j]) / h)), u2 = u * u, u3 = u2 * u;
  const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = 3 * u2 - 2 * u3, h11 = u3 - u2;
  const a = k.ps[j], b = k.ps[j + 1], ma = k.ms[j], mb = k.ms[j + 1];
  for (let c = 0; c < 3; c++) out[c] = h00 * a[c] + h10 * h * ma[c] + h01 * b[c] + h11 * h * mb[c];
  // Small wandering on top (sin² envelope: zero offset and zero speed at both ends), then a wave rolling across the flock as it regroups
  const e = Math.sin(Math.PI * Math.min(1, Math.max(0, (t - k.ts[0]) / (SKIM[1] - k.ts[0])))), w = k.wa * e * e;
  const lw = w * Math.sin(k.ww * t + k.wp), vw = .7 * w * Math.cos(.8 * k.ww * t + 2 * k.wp);
  const rg = smooth01((t - 11.85) / .15) * (1 - smooth01((t - 12.1) / .25)), wv = 42 * rg * Math.sin(k.lat * .011 - 13 * (t - 11.85));
  out[0] += k.rgt[0] * lw; out[1] += vw + wv; out[2] += k.rgt[2] * lw;
  // A steep incoming tangent can take a cubic below both waypoints.
  // Round the pull-out before deriving the pitch, bank and motion blur.
  const height=out[1]-YS-k.clearance;
  if (height<48) {
    const ramp=smooth01((t-k.ts[0])/.085)*smooth01((SKIM[1]-t)/.11);
    out[1]+=ramp*(48*Math.exp((height-48)/48)-height);
  }
  return out;
}
const skP = [0, 0, 0], skQ = [0, 0, 0], skM = [0, 0, 0];
// Banked heading: wings tip toward the inside of the turn (lean grows with sideways acceleration, at most ~50°); climb and dive pitch the body
// pitch: nose raised above the flight path by this angle (rad), a flare that tips the wings' plane toward the lens
function bankQ(Pm, P, Pq, dt, bird, pitch = 0) {
  const v = [Pq[0] - P[0], Pq[1] - P[1], Pq[2] - P[2]], f = nrm3(v);
  const ac = [0, 1, 2].map(c => (Pq[c] - 2 * P[c] + Pm[c]) / (dt * dt)), ad = ac[0] * f[0] + ac[1] * f[1] + ac[2] * f[2];
  let al = [ac[0] - f[0] * ad, ac[1] - f[1] * ad, ac[2] - f[2] * ad];
  const G = 2450, m = Math.hypot(al[0], al[1], al[2]), lim = G * .89;
  if (m > lim) al = al.map(x => x * lim / m);
  const U = [al[0], G + al[1], al[2]];
  if (pitch > 0) {
    const ud = U[0] * f[0] + U[1] * f[1] + U[2] * f[2], Y = nrm3([U[0] - f[0] * ud, U[1] - f[1] * ud, U[2] - f[2] * ud]), c = Math.cos(pitch), sn = Math.sin(pitch);
    return headQ([f[0] * c + Y[0] * sn, f[1] * c + Y[1] * sn, f[2] * c + Y[2] * sn], U, bird);
  }
  return headQ(v, U, bird);
}
// The dart (5.85–6.3): the new fish burst out past the lens, most of the near ones swimming straight at it or seen from above, so
// for a moment the shoal read as a clump of blue crystal spikes. Part of the way, each turns its flank to the lens, nose along its
// motion on screen (outward past the frame edge), dorsal side kept up
// Near fish only, the same in three more places where big fish pass close and from below many were slivers, crumpled slabs and
// blades: as the ring closes round the lens (6.2–6.7), as it opens out (7.3–7.85), and from 8.7 until the rising column turns its
// own flank to the lens (9.3–9.6)
function facePass(t) {
  const w = smooth01((t - 5.84) / .06) * (1 - smooth01((t - 6.12) / .2)), wn = smooth01((t - 8.66) / .08) * (1 - smooth01((t - 9.35) / .2))
    + smooth01((t - 6.18) / .1) * (1 - smooth01((t - 6.6) / .15)) + smooth01((t - 7.25) / .1) * (1 - smooth01((t - 7.75) / .15));
  if (w <= 0 && wn <= 0) return;
  const a = stateArr, [cp, cl] = seaCam(t, orbitPose(ST.DIVE)), cf = nrm3([cl[0] - cp[0], cl[1] - cp[1], cl[2] - cp[2]]);
  shards.forEach((s, i) => {
    if (s.lead || a[i * 4 + 3] < .5 || a[(3 * N + i) * 4 + 3] > .01) return;
    const P = [a[i * 4], a[i * 4 + 1], a[i * 4 + 2]], D = [cp[0] - P[0], cp[1] - P[1], cp[2] - P[2]], dl = Math.hypot(...D), V = D.map(c => c / dl);
    // An approaching fish banks away from the camera housing. Move the
    // whole animal, including its fins, outside the near-plane footprint.
    const depth = -D[0]*cf[0] - D[1]*cf[1] - D[2]*cf[2];
    const clearance = 28 + s.hl * (2.7+.82*Math.sin(s.sw));
    if (Math.abs(depth) < clearance*2.4 && dl < clearance*3) {
      const rx = -D[0]-cf[0]*depth, ry = -D[1]-cf[1]*depth, rz = -D[2]-cf[2]*depth;
      const offset = Math.max(.001, Math.hypot(rx,ry,rz));
      const push = (1-smooth01((Math.abs(depth)/clearance-.55)/1.85))
        * Math.max(0,clearance*1.45-offset)**2 / (clearance*1.45*offset);
      const ease = Math.max(w,wn);
      a[i*4] += rx*push*ease; a[i*4+1] += ry*push*ease; a[i*4+2] += rz*push*ease;
    }
    const o = (N + i) * 4, [x, y, z, q3] = [a[o], a[o + 1], a[o + 2], a[o + 3]];
    const X = [1 - 2 * (y * y + z * z), 2 * (x * y + q3 * z), 2 * (x * z - q3 * y)], Yc = [2 * (x * y - q3 * z), 1 - 2 * (x * x + z * z), 2 * (y * z + q3 * x)];
    const n = [2 * (x * z + q3 * y), 2 * (y * z - q3 * x), 1 - 2 * (x * x + y * y)], nv = Math.abs(n[0] * V[0] + n[1] * V[1] + n[2] * V[2]);
    const k = (.32+.19*Math.cos(s.bs)) * Math.max(w, wn * smooth01((s.hl * a[(3 * N + i) * 4] / dl * 1000 - 50) / 50)) * smooth01((.8 - nv) / .4);
    if (k <= 0) return;
    // Outward from the middle of the frame steadies the heading of a fish coming straight at the lens
    const r = [-D[0], -D[1], -D[2]], rc = r[0] * cf[0] + r[1] * cf[1] + r[2] * cf[2], R = [r[0] - cf[0] * rc, r[1] - cf[1] * rc, r[2] - cf[2] * rc], rl = Math.hypot(...R) + 1e-3;
    const xv = X[0] * V[0] + X[1] * V[1] + X[2] * V[2], F = [0, 1, 2].map(c => X[c] - V[c] * xv + .3 * R[c] / rl);
    const fv = F[0] * V[0] + F[1] * V[1] + F[2] * V[2], Fp = nrm3(F.map((c, j) => c - V[j] * fv));
    let Y = [V[1] * Fp[2] - V[2] * Fp[1], V[2] * Fp[0] - V[0] * Fp[2], V[0] * Fp[1] - V[1] * Fp[0]];
    if (Y[0] * Yc[0] + Y[1] * Yc[1] + Y[2] * Yc[2] < 0) Y = Y.map(c => -c);
    const q = qSlerp([x, y, z, q3], headQ(Fp, Y, 0), k);
    a[o] = q[0]; a[o + 1] = q[1]; a[o + 2] = q[2]; a[o + 3] = q[3];
  });
}
function skimPass(t) {
  if (t <= SKIM[0] || t >= SKIM[1]) return;
  const a = stateArr;
  const cp = seaCam(t, null)[0];
  for (const k of skimmers) {
    if (t <= k.ts[0]) continue;
    const wq = smooth01((t - k.ts[0]) / .12) * (1 - smooth01((t - SKIM[1] + .25) / .25));
    skimAt(k, t - .02, skM); skimAt(k, t, skP); skimAt(k, t + .02, skQ);
    let o = k.i * 4; a[o] = skP[0]; a[o + 1] = skP[1]; a[o + 2] = skP[2];
    if (wq > 0) {
      o = (N + k.i) * 4;
      // The closer a bird comes to its own pull-up, the more it
      // flares. Gliders keep their bank and show a thinner silhouette.
      const approach = smooth01((t-k.tb+.36)/.23)*(1-smooth01((t-k.tb-.09)/.25));
      const fl = (.035+.47*k.flare*k.flare)*approach;
      const rk = (.09+.51*k.flare)*approach;
      const q0 = [a[o], a[o + 1], a[o + 2], a[o + 3]];
      let qf = bankQ(skM, skP, skQ, .02, a[(3 * N + k.i) * 4 + 3], fl);
      if (rk > 0) {
        const V = nrm3([cp[0] - skP[0], cp[1] - skP[1], cp[2] - skP[2]]), f = nrm3([skQ[0] - skM[0], skQ[1] - skM[1], skQ[2] - skM[2]]);
        // Heading on screen: the motion with the line of sight taken out, steadied by world up (a bird flying straight away reads as nose up)
        const fv = f[0] * V[0] + f[1] * V[1] + f[2] * V[2], uv = V[1], F = [0, 1, 2].map(c => f[c] - V[c] * fv + .35 * ((c == 1 ? 1 : 0) - V[c] * uv));
        // Keep the side of the bird that faced the lens (belly or back) facing it
        const [x, y, z, w] = qf, n = [2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)], sg = n[0] * V[0] + n[1] * V[1] + n[2] * V[2] < 0 ? -1 : 1;
        const visible = Math.abs(n[0]*V[0]+n[1]*V[1]+n[2]*V[2]);
        qf = qSlerp(qf, headQ(F, V.map(c => c * sg), 1), rk*smooth01(visible/.29));
      }
      // Roll into the turn before pulling up. Birds peel away at
      // different times according to their own approach to the lens.
      const roll = .67*k.side*approach*Math.sin(k.wp+4.7*(t-k.tb));
      const c = Math.cos(roll*.5), s = Math.sin(roll*.5);
      const [x,y,z,h] = qf;
      qf = [c*x+s*h,c*y+s*z,c*z-s*y,c*h-s*x];
      const q = qSlerp(q0, qf, wq); a[o] = q[0]; a[o + 1] = q[1]; a[o + 2] = q[2]; a[o + 3] = q[3];
      // Store the displacement over a short exposure in the unused
      // texture, crack and fog channels. Both endpoints are analytic.
      const motion = (2*N+k.i)*4, exposure = wq*.037;
      a[motion] = (skQ[0]-skM[0])*exposure;
      a[motion+1] = (skQ[1]-skM[1])*exposure;
      a[motion+3] = (skQ[2]-skM[2])*exposure;
      // Some birds coast past on extended wings, others brake and pull up.
      const f = (4*N+k.i)*4+2;
      const brake = smooth01((t-k.tb+.19)/.16)*(1-smooth01((t-k.tb-.04)/.24));
      const effort = smooth01((k.wa-16)/18);
      a[f] += wq*brake*(.12+effort*.86-a[f]);
      // Asymmetric wrist flexion in the turn. The fish uses this
      // channel for its tail beat before the wings open.
      const bank = k.side*approach*(.18+.71*k.flare);
      a[f-2] += wq*(bank-a[f-2]);
    }
  }
}
// Wingbeats with a life of their own (10.48–12.35): each bird beats at its own pace, frantic straight out of the water, slowing as it settles
// into a glide with the odd burst of strokes (the skim pass adds the hard strokes of the rush and pull-up on top). Blends back to the sky's own beat by 12.35
function wingPass(t) {
  if (t < ST.SNAP || t >= SKIM[1]) return;
  const a = stateArr, w = 1 - smooth01((t - 12.0) / .35), u = t - ST.SNAP;
  const flight=elapsed(t)-elapsed(ST.SNAP), duration=elapsed(SKIM[1])-elapsed(ST.SNAP);
  const end = SKIM[1]-ST.SNAP, decayEnd = .54*(1-Math.exp(-end/.45)), decay = .54*(1-Math.exp(-u/.45));
  shards.forEach((s, i) => {
    if (s.lead && t<10.5) return;
    const bo = (3 * N + i) * 4 + 3, bd = a[bo];
    if (bd < .01) return;
    const f = (4 * N + i) * 4, r = (s.sw * 7.31) % 1, fr = 10 * (.8 + .4 * r);
    // Same phase as the old beat at the snap, then its own frequency (×2.2 at first, easing off)
    // Match the nearest full beat at the handoff. Interpolating the
    // unwrapped phases can make a wing reverse for several revolutions.
    const turns = Math.round((fr*(duration+decayEnd)-10*end)/TAU)*TAU;
    const ph = s.sw + 10*ST.SNAP + fr*(flight+decay) - turns;
    const align=10*SKIM[1]-10*ST.SNAP-fr*(duration+decayEnd)+turns;
    const beat=ph+smooth01((t-12.13)/.22)*align;
    const d=beat-a[f+1];
    a[f+1]+=smooth01((bd-.01)/.92)*smooth01(u/.18)*Math.atan2(Math.sin(d),Math.cos(d));
    const burst = Math.pow(Math.max(0, Math.sin(1.9 * flight + 6.28 * r)), 6);
    const amp = bd * (.21 + .36*r + .39 * Math.exp(-u / .5) + .43 * burst);
    a[f + 2] += w * (amp - a[f + 2]);
  });
}
// New fish's first breath (5.42–6.2): right after the fold the whole cluster turns to the lens as one with a silver flash running out
// from the middle; the 8 nearest fish swim across the lens while the others follow in a widening stream that runs in
// at the lens and curls up toward the bright surface. Paths meet the old ones in position and velocity at both ends,
// so nothing before 5.42 or from 6.2 on moves
const GUST = [5.42, 6.2];
let gust = [];
const gP = [0, 0, 0], gQ = [0, 0, 0, 1], gA = [0, 0, 0], gB = [0, 0, 0];
// (planning runs at the tap, so set the sea clock to t while sampling the old path, as the render will)
const gBase = (s, t) => { const k = simT; simT = simAt(t); fishAt(s, t, gP, gQ); simT = k; return gP.slice(); };
const herm4 = (k, t, out) => {
  let j = 0;
  while (j < k.ts.length - 2 && t > k.ts[j + 1]) j++;
  const h = k.ts[j + 1] - k.ts[j], u = Math.min(1, Math.max(0, (t - k.ts[j]) / h)), u2 = u * u, u3 = u2 * u;
  const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = 3 * u2 - 2 * u3, h11 = u3 - u2;
  const a = k.ps[j], b = k.ps[j + 1], ma = k.ms[j], mb = k.ms[j + 1];
  for (let c = 0; c < 3; c++) out[c] = h00 * a[c] + h10 * h * ma[c] + h01 * b[c] + h11 * h * mb[c];
  return out;
};
const hermPath = (ts, ps, m0, m1) => {
  const ms = [m0];
  for (let i = 1; i < ps.length - 1; i++) ms.push([0, 1, 2].map(c => (ps[i + 1][c] - ps[i - 1][c]) / (ts[i + 1] - ts[i - 1])));
  ms.push(m1);
  return { ts, ps, ms };
};
let gStream = null;
function planGust(rng) {
  gust = [];
  const fish = shards.filter(s => !s.school);
  if (!fish.length) return;
  const t0 = GUST[0], t1 = GUST[1], [c0, f0] = camAt(t0);
  const rows = fish.map(s => {
    const p0 = gBase(s, t0), p0n = gBase(s, t0 + .02), p1 = gBase(s, t1), p1p = gBase(s, t1 - .02);
    return { s, p0, p1, v0: p0n.map((v, c) => (v - p0[c]) / .02), v1: p1.map((v, c) => (v - p1p[c]) / .02), d: (p0[0] - c0[0]) * f0[0] + (p0[1] - c0[1]) * f0[1] + (p0[2] - c0[2]) * f0[2] };
  });
  rows.sort((a, b) => a.d - b.d);
  // Stream spine: the cluster's middle → in toward the lens, low and right of center → curving up and left toward the bright surface
  const C = cloudAt(t0), S0 = [C[0], C[1] - 110, C[2]];
  const [ca, fa, ra, ua] = camAt(5.66), [cb, fb, rb, ub] = camAt(5.95);
  const S1 = [0, 1, 2].map(k => ca[k] + fa[k] * 330 + ra[k] * 85 - ua[k] * 75);
  const S2 = [0, 1, 2].map(k => cb[k] + fb[k] * 680 - rb[k] * 140 + ub[k] * 250);
  gStream = hermPath([0, .5, 1], [S0, S1, S2], [0, 1, 2].map(k => (S1[k] - S0[k]) * 1.4), [0, 1, 2].map(k => (S2[k] - S1[k]) * 1.2));
  const R = Math.max(...rows.map(r => Math.hypot(r.p0[0] - S0[0], r.p0[1] - S0[1], r.p0[2] - S0[2])), 1);
  rows.forEach((r, n) => {
    const a = rng(), b = rng(), c = rng(), d = rng(), e = rng();
    const g = { s: r.s, i: shards.indexOf(r.s), d0: Math.hypot(r.p0[0] - S0[0], r.p0[1] - S0[1], r.p0[2] - S0[2]) / R };
    // Each fish's own turn time, flash strength and aim (derived from the draws above so later planners keep their numbers)
    const h1 = (a * 7.31 + e * 3.17) % 1, h2 = (b * 5.13 + d * 9.71) % 1;
    g.fa = .4 + .6 * h1; g.aim = [(h1 - .5) * 260, (h2 - .5) * 200, ((h1 + h2) % 1 - .5) * 220];
    g.tw = n < 8 ? .015 * n : 0;
    if (n < 8) {
      // Swims across just in front of the lens, side on and whole in the frame (a close fish head-on reads only as a glass slab):
      // swings round to cross at tA, at staggered depths, gone off the side 0.3 s later, then swims round back into the school
      // It crossed the frame half folded (a crumpled slab at 5.5): these eight finish their fold in half the time
      r.s.gq = 1;
      const side = n % 3 ? 1 : -1, tA = 5.52 + .30 * n / 7 + .038 * (h2-.5), [cA, fA, rA, uA] = camAt(tA), [cB, fB, rB] = camAt(tA + .3);
      const pA = [0, 1, 2].map(k => cA[k] + fA[k] * (237 + 217 * a + 91 * (n % 2)) - rA[k] * side * (10 + 30 * b) + uA[k] * (32*(n-3.5) + 38*(c-.5)));
      const pB = [0, 1, 2].map(k => cB[k] + fB[k] * (169 + 104 * d) + rB[k] * side * (230 + 80 * e));
      g.near = hermPath([t0, tA, tA + .3, t1], [r.p0, pA, pB, r.p1], r.v0, r.v1);
      g.near.ms[1] = [0, 1, 2].map(k => rA[k] * side * (375 + 285 * d) - fA[k] * (92 + 135 * c) + uA[k] * (h1-.5) * 210);
    } else {
      g.lag = .28 * g.d0 + .13 * a;
      g.release = 5.69 + .48*g.lag + .058*h2;
      g.duration = .49 + .11*h1; g.tw = Math.max(0, g.lag - .05 + .03 * (h2 - .5));
      g.rel = [0, 1, 2].map(k => r.p0[k] - S0[k]);
      const th = TAU * b, ph = Math.acos(2 * c - 1), rr = 53 + 146 * Math.sqrt(d);
      // Aim into the same quadrant as the eventual orbit. Close
      // neighbours take parallel routes instead of crossing the centre.
      g.tight = [rr*Math.sin(ph)*Math.cos(th),rr*Math.sin(ph)*Math.sin(th)*.7,rr*Math.cos(ph)];
      g.exit = r.p1.map((x,i) => x-.17*r.v1[i]);
      for (let i=0;i<3;i++) g.tight[i] = g.tight[i]*.83 + .37*(g.exit[i]-S2[i]);
    }
    gust.push(g);
  });
}
const gS = [0, 0, 0];
function gustPos(g, t, base, out) {
  if (g.near) return herm4(g.near, t, out);
  const u = Math.min(1, Math.max(0, (t - GUST[0] - g.lag) / g.duration)), ue = u * u * (3 - 2 * u), k = smooth01(u / .4);
  herm4(gStream, ue, gS);
  const w = smooth01((t-GUST[0])/.08);
  const turn = smooth01((t-g.release)/(GUST[1]-g.release));
  const join = smooth01((t-5.94)/.26);
  for (let c=0;c<3;c++) {
    const path = gS[c]+g.rel[c]*(1-k)+g.tight[c]*k;
    const target = g.exit[c]+(base[c]-g.exit[c])*join;
    out[c] = base[c]+(path+(target-path)*turn-base[c])*w;
  }
  return out;
}
// Breach order (10.3–10.87): the school leaves the water from the middle of the column outward instead of in one random burst.
// Each leaper runs a little ahead of or behind its own clock (at most 0.1 s), fading back to it before the birds are
// re-planned at 10.88, so the paths, the sky and everything from 10.87 on are untouched. Its spray follows the new moment
const brEnv = t => smooth01((t - 10.3) / .1) * (1 - smooth01((t - 10.64) / .23));
const brD = (s, t) => (s.bd ? s.bd * brEnv(t) : 0);
function planBreach() {
  const L = shards.filter(s => !s.stay && !s.lead), o = {};
  if (!L.length) return;
  const story = f => { let a = 10, b = 11.3; for (let k = 0; k < 40; k++) { const m = (a + b) / 2; if (fishW(m) < f) a = m; else b = m; } return (a + b) / 2; };
  const rows = L.map(s => { const ls = story(s.tr + s.dr); pieceAt(s, ls, o); return { s, ls, x: o.x, z: o.z }; });
  const cx = rows.reduce((a, r) => a + r.x, 0) / rows.length, cz = rows.reduce((a, r) => a + r.z, 0) / rows.length;
  const lo = Math.min(...rows.map(r => r.ls)), span = Math.max(...rows.map(r => r.ls)) - lo;
  rows.forEach(r => { r.d = Math.hypot(r.x - cx, r.z - cz) * (.85 + .3 * ((r.s.sw * 6.1) % 1)); });
  rows.sort((a, b) => a.d - b.d);
  rows.forEach((r, n) => {
    const want = lo + span * n / Math.max(1, rows.length - 1);
    r.s.bd = Math.max(-.1, Math.min(.1, r.ls - want));
    // When the fish now actually leaves the water (solve t + bd·env(t) = its own leap), for its spray
    let a = 10, b = 11.3;
    for (let k = 0; k < 40; k++) { const m = (a + b) / 2; if (m + r.s.bd * brEnv(m) < r.ls) a = m; else b = m; }
    r.s.ltv = fishW((a + b) / 2);
  });
}
function gustPass(t) {
  if (t <= GUST[0] || t >= GUST[1] || !gust.length) return;
  const a = stateArr, cp = camera.position, wq = smooth01((t - GUST[0]) / .06) * (1 - smooth01((t - GUST[1] + .2) / .2));
  for (const g of gust) {
    let o = g.i * 4;
    const base = [a[o], a[o + 1], a[o + 2]];
    // Base position a moment later, for this fish's heading
    gustPos(g, t, base, gA);
    fishAt(g.s, t + .02, gP, gQ); gustPos(g, t + .02, gP, gB);
    a[o] = gA[0]; a[o + 1] = gA[1]; a[o + 2] = gA[2];
    if (t>5.5 && a[(3*N+g.i)*4+2] === 1) {
      const motion = (2*N+g.i)*4, exposure = wq*.24;
      a[motion] = (gB[0]-gA[0])*exposure;
      a[motion+1] = (gB[1]-gA[1])*exposure;
      a[motion+3] = (gB[2]-gA[2])*exposure;
    }
    o = (N + g.i) * 4;
    let dir = [gB[0] - gA[0], gB[1] - gA[1], gB[2] - gA[2]];
    // The turn: before it moves off, each fish swings its nose round to the lens
    const tl = 1 - smooth01((t - GUST[0] - (g.lag || 0) - .02) / .06);
    if (tl > 0 && !g.near) dir = [dir[0] + (cp.x + g.aim[0] - gA[0]) * .02 * tl, dir[1] + (cp.y + g.aim[1] - gA[1]) * .02 * tl, dir[2] + (cp.z + g.aim[2] - gA[2]) * .02 * tl];
    // Each fish swings round at its own moment, rippling out from the middle instead of the whole school snapping together
    const wqi = wq * smooth01((t - GUST[0] - g.tw) / .12);
    if (!g.near) {
      // The spine of the school turns before the tail catches up.
      const sweep = smooth01((t-5.67-g.lag*.52)/.13)*(1-smooth01((t-5.96)/.19));
      const speed = Math.hypot(...dir)*sweep;
      dir[0] -= speed*.94;
      dir[1] = dir[1]*(1-.56*sweep)+speed*.26;
    }
    if (Math.hypot(...dir) > 1e-3 && wqi > 0) {
      // Pouring in at the lens and wheeling off, most fish swim near the line of sight with their flank edge-on to it, and the
      // stream read as a tangle of glass splinters rather than fish (5.6–6.1). Each rolls toward showing its flank to the lens,
      // the way a school flashes as it turns
      let up = [0, 1, 0];
      const rk = (.22+.5*g.fa) * smooth01((t - 5.56) / .12);
      if (rk > 0) {
        const X = nrm3(dir), V = nrm3([gA[0] - cp.x, gA[1] - cp.y, gA[2] - cp.z]), xv = X[0] * V[0] + X[1] * V[1] + X[2] * V[2];
        const Vp = [V[0] - X[0] * xv, V[1] - X[1] * xv, V[2] - X[2] * xv], m = Math.hypot(...Vp);
        if (m > .15) {
          let Y = [Vp[1] * X[2] - Vp[2] * X[1], Vp[2] * X[0] - Vp[0] * X[2], Vp[0] * X[1] - Vp[1] * X[0]];
          if (Y[1] < 0) Y = Y.map(v => -v);
          const k = rk * smooth01((m - .15) / .2);
          up = nrm3([Y[0] * k, 1 - k + Y[1] * k, Y[2] * k]);
        }
      }
      const q0 = [a[o], a[o + 1], a[o + 2], a[o + 3]], q = qSlerp(q0, headQ(dir, up, 0), wqi);
      a[o] = q[0]; a[o + 1] = q[1]; a[o + 2] = q[2]; a[o + 3] = q[3];
    }
    // Silver flash running out from the middle as they bank (two rings), and the near ones kick hard as they pass
    const fl = 1.7 * Math.exp(-Math.pow((t - 5.42 - .22 * g.d0) / .05, 2)) + .8 * Math.exp(-Math.pow((t - 5.56 - .22 * g.d0) / .05, 2));
    const f = (2 * N + g.i) * 4 + 2; a[f] = Math.max(a[f], fl * wq * g.fa);
    const x = (4*N+g.i)*4;
    const kick = g.near ? 1.6 : 1.48*Math.exp(-(((t-g.release+.04)/.095)**2));
    a[x] = Math.max(a[x],kick*wq);
  }
}
// The first tailbeat rolls nearby splinters out of the way. Work in
// the local plane of each tail so the current follows an off-centre dive.
function firstStroke(t) {
  const guides=shardMat.uniforms.uGuides.value;
  const a=stateArr;
  for (const id of [guides.x,guides.y,guides.z]) {
    const lead=shards[id], age=t-lead.ft;
    if (age<.28 || age>.97) continue;
    const j=id*4, q=j+N*4;
    const x=a[q],y=a[q+1],z=a[q+2],w=a[q+3];
    const range=lead.hl*a[j+12*N];
    const tx=a[j]-range*(1-2*(y*y+z*z));
    const ty=a[j+1]-range*2*(x*y+w*z);
    const tz=a[j+2]-range*2*(x*z-w*y);
    for(let i=0;i<N;i++) {
      const s=shards[i];
      if (s.guide || s.school) continue;
      const p=i*4,dx=a[p]-tx,dy=a[p+1]-ty,dz=a[p+2]-tz;
      const rad=Math.sqrt(dx*dx+dy*dy+dz*dz);
      if (rad>358) continue;
      const u=age-.246-rad*.00068;
      const push=smooth01(u/.19)*(1-smooth01((age-.54)/.43))
        *(1-smooth01(rad/358))*(1-smooth01((t-5.2)/.37));
      a[p]+=(dx*.44-127)*push;
      a[p+1]+=(dy*1.16+dz*.64)*push;
      a[p+2]+=(dz*.29-dy*.43)*push;
    }
  }
}
// Moving neighbours open first ahead of a passing snout, roll
// away, then drift back as the tail clears them.
function partShoal(t) {
  const ids=shardMat.uniforms.uGuides.value, a=stateArr;
  for (const id of [ids.x,ids.y,ids.z]) {
    const mid=6.83+.216*(shards[id].guide-1);
    const w=smooth01((t-mid+.35)/.19)*(1-smooth01((t-mid-.17)/.26));
    if (!w)continue;
    const base=id*4;
    const beat=elapsed(t)-elapsed(mid);
    const stroke=Math.exp(-(((beat+.36)/.26)**2))+.76*Math.exp(-(((beat-.51)/.21)**2));
    a[base+16*N]+=w*(.15+1.42*stroke);
    a[base+16*N+1]+=w*.8*Math.sin(beat*4.3);
    for(let i=0;i<N;i++) {
      const s=shards[i];
      if(s.guide)continue;
      const j=i*4, x=a[j]-a[base], y=a[j+1]-a[base+1], z=a[j+2]-a[base+2];
      const d=x*x+y*y+z*z;
      if(d>115600)continue;
      const near=w*(1-smooth01(Math.sqrt(d)/340));
      const side=Math.tanh((x+.58*z+13*Math.cos(s.bs))/33);
      const tilt=near*side;
      a[j]+=tilt*67; a[j+1]+=near*y*.33; a[j+2]+=tilt*42;
      const q=j+4*N, h=Math.sin(.41*tilt), k=Math.cos(.41*tilt);
      const r=a[q], b=a[q+1], c=a[q+2], m=a[q+3];
      a[q]=k*r+h*m; a[q+1]=k*b+h*c; a[q+2]=k*c-h*b; a[q+3]=k*m-h*r;
    }
  }
}
function updateShards(t) {
  for (let i = 0; i < N; i++) {
    const s = shards[i];
    // Sky: leaping fish become birds following the sky trajectory; underwater ones hide. In space, birds burn red from the edges and shrink into sparks
    if (t >= SK.S0) {
      if (s.stay || t > SPU.IGN1 + .2) { writeState(i, 0, -9e4, 0, 1, Q0, 0, 0, 0, 0, 0); continue; }
      skyBirdAt(s, t, po);
      po.y += riseAt(t) * 1.12;
      // The sunrise sweeps out along the spokes: each bird flashes gold the instant it's reached and is gone into its sparks within ~0.15 s
      // Breathing waves flash each bird's backlit edge gold as they pass (well before the sunrise burns them for real)
      const tg = s.sk.tig, heat = Math.max(smooth01((t - tg + .13) / .14), .85 * po.glow), gone = smooth01((t - tg + .01) / .12);
      writeState(i, po.x, po.y, po.z, 1, po.q, 0, 0, 0, 0, po.sc * (1 - gone), heat, 1, po.bird);
      writeFx(i, po.swim, po.ph, po.flap, s.hl);
      continue;
    }
    if (s.school) {
      if (t < s.ft - .05) { writeState(i, 0, -9e4, 0, 1, Q0, 0, 0, 0, 0, 0); continue; }
      pieceAt(s, t + brD(s, t), po);
      writeState(i, po.x, po.y, po.z, 1, po.q, 0, 0, ringFlash([po.x, po.y, po.z], t), 0, smooth01((t - s.ft) / .5), 0, 1, po.bird);
      writeFx(i, po.swim, po.ph, po.flap, s.hl);
      continue;
    }
    // Sinking shard; from its morph time on, a glass fish (hover → dart past the lens → join the school)
    const fold = s.first ? .6 : s.guide ? .43 : s.gq ? .32 : .6;
    let q, glow, m = 0;
    if (t < s.ft) {
      q = shardAt(s, t, hp);
      if (s.drop && t > DROP[0] && t < DROP[1]) {
        dropAt(s.drop, t, hp);
        if (s.drop.hero) {
          const turn = s.guide ? (t - 2.96) / .48 : (t - 2.98) / .25;
          q = qSlerp(q, s.drop.face, smooth01((t - 2.55) / .2) * (1 - smooth01(turn)));
        }
      }
      const ck = smooth01((t - s.cd) / .07);
      // Sea light bleeds through cracks; flares on the second knock before fading
      glow = s.cl * ck * (t > T_HOLD + .01 ? 1.8 : 1) * (1 - smooth01((t - T_BURST - .1) / .45));
      // Rim lights up just before the shard folds into a fish
      glow += (s.first ? 2.8 : .86) * smooth01((t - s.ft + .12) / .12);
    } else {
      m = smooth01((t - s.ft) / fold);
      fishAt(s, t + brD(s, t), hp, hq);
      q = m < 1 ? qSlerp(shardAt(s, Math.min(t, s.ft + .6), v3s), hq, m) : hq.slice();
      glow = s.first ? 2.8 * (1 - smooth01((t - s.ft - .45) / .4)) : .86 * (1 - smooth01((t - s.ft - .2) / .35));
    }
    const life = s.guide ? smooth01(((t-s.ft)/fold-.18)/.91)
      : smooth01(((t-s.ft)/fold-.58)/.52);
    // The first piece to change is drawn larger while it changes alone, back to its size before the dart
    const hs = s.first ? 1 + .45 * smooth01((t - s.ft + .15) / .25) * (1 - smooth01((t - s.ft - .75) / .35)) : 1;
    writeState(i, hp[0], hp[1], hp[2], m, q, 0, glow, flashAt(s, t, hp, q) + ringFlash(hp, t), 0, hs, 0, life, m > 0 ? po.bird || 0 : 0);
    if (s.guide) shardMat.uniforms.uBow.value.setComponent(s.guide-1, m > 0 ? po.bow||0 : 0);
    // Tail flick once the fold completes (one big stroke as the tail opens), harder swimming on the dart, then the school's own rhythm
    const fl = m > 0 ? m * (.45 + 2.2 * smooth01((t - s.ft - .5) / .08) * (1 - smooth01((t - s.ft - .62) / .3)) + .5 * smooth01((t - dartT(s)) / .15) * (1 - po.j)) : 0;
    writeFx(i, m > 0 ? fl + (po.swim - fl) * po.j : 0, m > 0 ? po.ph : 0, m > 0 ? po.flap * po.j : 0, s.hl);
  }
  if (t>4.58 && t<5.57) firstStroke(t);
  if (t>6.48 && t<7.7) partShoal(t);
  if (t>4.6 && t<10.65) {
    const end=elapsed(9.82)-elapsed(4.6)-5.22;
    const extra=Math.min(end,elapsed(t)-elapsed(4.6)-(t-4.6));
    for (let i=0;i<N;i++) {
      const k=4*(4*N+i), b=stateArr[4*(3*N+i)+3];
      if (b<.01 && t<10.02) {
        const phase=extra*(5+1.7*Math.sin(shards[i].sw));
        if(t<6.24){
          const lag=shards[i].guide===1?0:.44*Math.sin(shards[i].sw);
          const u=elapsed(t)-lag, reach=smooth01((t-4.6)/.26)*(1-smooth01((t-5.85)/.39));
          const kick=Math.exp(-(((u-9.07)/.21)**2))+.88*Math.exp(-(((u-10.44)/.18)**2));
          stateArr[k]*=1.+reach*(1.39*kick-.65);
          stateArr[k+1]+=reach*.94*Math.sin(3.6*(u-9.07));
        }
        stateArr[k+1]+=phase-smooth01((t-9.82)/.2)*Math.atan2(Math.sin(phase),Math.cos(phase));
      }
    }
  }
  gustPass(t);
  // After looking back, the pilot arcs out into the shoal. Keep its
  // bank and distance continuous over the handoff to the school.
  if(t>4.98 && t<6.08) {
    const i=shardMat.uniforms.uGuides.value.x*4;
    const k=smooth01((t-4.98)/.2)*(1-smooth01((t-5.71)/.37));
    const [eye,f,r,u]=camAt(t), run=smooth01((t-5.12)/.67);
    const range=262+312*run;
    const side=-12+73*Math.sin(run*4.1), lift=27-71*run+24*Math.sin(run*6.1);
    const yaw=.12+2.57*smooth01((t-5.19)/.46);
    const q=headQ(f.map((v,j)=>v*Math.sin(yaw)+r[j]*Math.cos(yaw)-u[j]*.21),u,0);
    for(let j=0;j<3;j++)stateArr[i+j]+=k*(eye[j]+range*f[j]+side*r[j]+lift*u[j]-stateArr[i+j]);
    const iq=i+4*N;
    stateArr.set(qSlerp(stateArr.subarray(iq,iq+4),q,k),iq);
  }
  facePass(t);
  wingPass(t);
  skimPass(t);
  passage(following,t,N,stateArr);
  stateTex.needsUpdate = true;
}
function buildSteady(reuse) {
  if (!reuse || !targets) targets = makeTargets(mulberry32(7));
  const rng = mulberry32(11);
  shards = targets.map(t => {
    const r = resample(t.poly, t.cx, t.cy, RES), ax = randAxis(rng);
    return { cx: t.cx, cy: t.cy, srcR: r, dstR: r, dx: t.cx, dy: t.cy, sel: true, tile: t.tile, arrived: true, ax: ax[0], ay: ax[1], az: ax[2], w: (2.5 + rng() * 4) * (rng() < .5 ? -1 : 1) };
  });
  tiles.forEach(T => { T.doneAt = 0; });
  rebuildGeometry();
}
// Cooled gold seams: thin enough that the posters read through them (was .5, which drew over titles); hover lights them up
const SEAM = .3;
// Cast: 9 pieces per tile appear white-hot as molten gold lands, cooling inward to reveal the poster with golden seams
function startCast() {
  castOn = true; shardMat.uniforms.uSeams.value = 1;
  buildSteady(false);
  shards.forEach(s => { const T = tiles[s.tile]; s.pd = .07 * Math.hypot(s.dx - T.cx, s.dy - T.cy) / (T.s * .7); });
  tilePlayed = new Uint8Array(9);
}
function updateCast(t, live) {
  for (let i = 0; i < N; i++) {
    const s = shards[i], a = t - castT[s.tile] - s.pd;
    if (a < 0) { writeState(i, s.dx, s.dy, 0, 1, Q0, 1, 0, 0, 0, 0, 0, 1); continue; }
    // Continue the radial travel of the drops. Each facet flips out
    // of the stream, catches the light and seats in its own plane.
    const phase=2.39996*i, x=Math.cos(phase), y=Math.sin(phase);
    const fall=1-smooth01(a/(.485+.069*x)), roll=(.77+.45*y)*fall, sn=Math.sin(roll);
    const back=fall*(.55+.13*x), side=.087*fall*y;
    hq[0]=sn*x; hq[1]=sn*y; hq[2]=0; hq[3]=Math.cos(roll);
    const dx=s.dx-SW.x, dy=s.dy-SW.y;
    writeState(i, s.dx-back*dx-side*dy, s.dy-back*dy+side*dx, D*fall*(.14+.29*x), 1, hq, 1, 0,
      (.91+.36*y)*Math.exp(-a/.22)+SEAM*smooth01(a/.44), 0,
      1-.41*fall, (.67+.11*x)*(1-smooth01(a/.69)), 1);
  }
  stateTex.needsUpdate = true;
  // Tiles land in three rings (center, edges, corners): one buzz per ring, its notes rolled a beat apart instead of stacked into one cluster
  let k = 0;
  castOrder.forEach((j, r) => { if (!tilePlayed[j] && t >= castT[j]) { tilePlayed[j] = 1; if (live) tileDone(r, k++); } });
}
// ✻ brightness: faint bleed through cracks → ignites on shatter (sunlight flooding the sea) → burst
const igniteAt = t => {
  if (t >= T_BANG) return 1 + 1.2 * Math.exp(-(t - T_BANG) / .2);
  if (t < T_BURST + .03) return .16 * smooth01(t / .3);
  return t < .62 ? .16 + 1.59 * smooth01((t - T_BURST - .03) / .19) : 1 + .75 * Math.exp(-(t - .62) / .28);
};
function setCam(yaw, pitch, dk, lx, ly, lz, jx = 0, jy = 0) {
  const r = D * dk, cp = Math.cos(pitch);
  camYaw = yaw; camPitch = pitch;
  camera.position.set(lx + r * Math.sin(yaw) * cp + jx, ly + r * Math.sin(pitch) + jy, lz + r * Math.cos(yaw) * cp);
  camL.set(lx + jx, ly + jy, lz);
  camera.lookAt(camL);
}
const resetCam = () => setCam(0, 0, 1, 0, 0, 0);
const CUES = [
  [T_BURST, () => play('shatter', .8)],
  [.52, () => play('ignite', .6)],
  [SPU.IGN0, () => play('ignite', .45)],
  [T_BANG, () => { play('boom', .9); play('shatter', .75); vibrate(60); if (snd && sndOn) snd.bang(); }],
];
// What knocks from the other side is felt in the hand (phones that can): played seconds, then buzz, pause, buzz … in ms
const FELT = [[.42, [26, 40, 60]], [3.0, [34]], [10.95, [10, 250, 8]], [12.65, [10, 250, 8]], [14.35, [9, 250, 7]], [16.05, [9, 250, 7]], [27.6, [28, 240, 24]], [28.05, [5, 30, 6, 30, 7, 26, 6, 30, 5]], [33.35, [18]],
  [35.6, [5, 36, 6, 30, 8, 26, 9, 24, 8, 26, 6, 32, 5]], [56.27, [45, 60, 22]], [59.0, [40, 50, 16]], [79.9, [12, 260, 12]], [87.45, [10, 22, 14, 18, 22, 12, 44]], [94.85, [12]], [95.47, [12]], [INSIDE.KNOCK, [22, 230, 26]]];
FELT.forEach(([sec, p]) => CUES.push([storyAt(sec), () => vibrate(p)])); CUES.sort((a, b) => a[0] - b[0]);

// Bullet time camera pose: dolly forward and orbit sideways (knock right → orbit left)
function orbitPose(t) {
  const k = easeIO(clamp01((t - T_ORB0) / (T_ORB1 - T_ORB0))), push = smooth01((t - T_BURST) / .6) * 150;
  const yaw = orbit.yaw * k, pitch = .22 * k, r = D - push - .08 * k * D, cp = Math.cos(pitch);
  const lx = orbit.ax * k, ly = orbit.ay * k, lz = orbit.az * k;
  return [[lx + r * Math.sin(yaw) * cp, ly + r * Math.sin(pitch), lz + r * Math.cos(yaw) * cp], [lx, ly, lz], yaw, pitch];
}
const setFov = f => { if (Math.abs(camera.fov - f) > 1e-3) { camera.fov = f; camera.updateProjectionMatrix(); } };
// Sea camera is framed for 4:3 landscape; widen FOV on portrait screens to preserve at least 60% horizontal FOV (capped at 95°)
// Widen portrait FOV further for the sky ✻ formation (k up to .94) so side spokes don't clip the screen edges
const fitFov = (f, k = .8) => { const t = Math.tan(f * Math.PI / 360), t2 = Math.max(t, t * k * H / W); return Math.min(95, Math.atan(t2) * 360 / Math.PI); };
let seaOn = false;
const gaze = { x: 0, y: 0, tx: 0, ty: 0 };
// Press and hold anywhere in the film and time thickens under the finger: everything hangs there, to be looked round. Let go and it runs on.
// grip.k: 0 as normal .. 1 held. The knock that began the press goes on ringing at its own pace
const starAt = new THREE.Vector3();
let again = false;   // they have seen it through once before
const grip = { down: 0, x: 0, y: 0, k: 0, used: false, print: false };
const unGrip = () => { if (grip.down && grip.k > .93 && performance.now() - grip.down > 1300) grip.print = true; grip.down = 0; };
let keep = null;
const GRIP_ON = 360;
function gripTick(now, dt) {
  const want = grip.down && now - grip.down > GRIP_ON && seaOn && !holding && !knock3 && tIntro > ST.SPLASH + .1 && tIntro < SPU.FALL0 ? 1 : 0;
  if (want && !grip.on) vibrate(6); grip.on = want;
  if (want && !grip.used) { grip.used = true; hint(2); }
  grip.k += (want - grip.k) * (1 - Math.exp(-dt * (want ? 5.5 : 7))); if (!want && grip.k < .004) grip.k = 0;
  if (snd && sndOn) snd.grip(grip.k);
  return 1 - .955 * grip.k;
}

function updateIntro(live) {
  const t = tIntro;
  while (cueI < CUES.length && t >= CUES[cueI][0]) { if (live) CUES[cueI][1](); cueI++; }
  ignite = igniteAt(t);
  const shB = t > T_BANG ? smooth01((t - T_BANG) / .28) * (1 - smooth01((t - T_BANG - .5) / 1.3)) : 0;
  dustMat.uniforms.uShock.value = shB;
  if (t > T_BANG) dustMat.uniforms.uImpact.value.set(SW.x, SW.y);
  const sh = !live ? 0 : 3 * Math.exp(-t / .08) + (t > T_HOLD && !holding ? 8 * Math.exp(-(t - T_HOLD) / .1) : 0)
    + (t > ST.SPLASH ? 9 * Math.exp(-(t - ST.SPLASH) / .16) : 0) + (t > T_BANG ? 12 * Math.exp(-(t - T_BANG) / .14) : 0);
  const still = 1 - grip.k, jx = (Math.random() - .5) * sh * still, jy = (Math.random() - .5) * sh * still;
  seaOn = t < T_BANG;
  // Camera: bullet time side orbit → dive through the breach → sea.js & sky.js paths → space.js path, ending head-on awaiting the burst
  if (seaOn) {
    const [p, q, fov, roll] = t < ST.DIVE ? orbitPose(t) : seaCam(t, orbitPose(ST.DIVE));
    const f = t < ST.DIVE ? FOV : fov + (fitFov(fov, .8 + .14 * smooth01((t - SK.FORM0) / 1.2)) - fov) * smooth01((t - ST.DIVE) / (ST.SPLASH - ST.DIVE));
    if (t < SPU.RISE0) { camera.position.set(p[0] + jx, p[1] + jy, p[2]); camL.set(q[0] + jx, q[1] + jy, q[2]); camera.lookAt(camL); if (roll && t > ST.DIVE) camera.rotateZ(roll); setFov(f); }
    else {
      camBase.p = p; camBase.q = q; camBase.fov = f;
      spaceCam(t, camBase, camP);
      camera.position.set(camP.pos.x + jx, camP.pos.y + jy, camP.pos.z); camera.quaternion.copy(camP.quat); setFov(camP.fov);
    }
    idler.base.position.copy(camera.position); idler.base.quaternion.copy(camera.quaternion);
    // A window and not a video: the view leans a little after the mouse, or after a finger drawn across the glass
    if (live && !REDUCE) {
      const k = 1 - Math.exp(-frameDt * 2.6), w = smooth01((t - ST.SPLASH - .2) / .8) * (1 - smooth01((elapsed(t) - INSIDE.GATHER + 2.2) / 1.6));
      gaze.x += (gaze.tx - gaze.x) * k; gaze.y += (gaze.ty - gaze.y) * k;
      if (w > 0) {
        // Held, it is no longer a lean but a walk round the thing that hangs there
        const g = grip.k * w, near = t < SPU.RISE0;
        camera.rotateY(gaze.x * (-.055 * w + (near ? .24 : -.10) * g)); camera.rotateX(gaze.y * (.038 * w + (near ? -.05 : .07) * g));
        if (near) { camera.translateX(gaze.x * (16 * w + 130 * g)); camera.translateY(gaze.y * 7 * w); }
      }
    }
  } else { setFov(FOV); setCam(0, 0, 1, 0, 0, 0, jx, jy); }
  if (live && again) idler.ride(elapsed(t), camera, frameDt);
  if (live && (grip.k || idler.busy)) { if (idler.tick(grip.k, camera, grip.x / W * 2 - 1, gaze.x, frameDt, t > SPU.RISE0 ? 2 : camera.position.y > YS ? 1 : 0) && snd && sndOn) snd.hello(); }
  if (t >= T_BANG && !castOn) startCast();
  if (castOn) updateCast(t, live); else if (seaOn) updateShards(t);
  updateDrops(t);
  // Third knock: the guides type a line while time is frozen waiting for a knock; in freeze-frame debug, auto-knock on the ✻ speck on schedule
  if (t >= SPU.FREEZE && !knock3) {
    if (!live && t >= SPU.WAIT) knockThird(null, false);
    else if (live && sayAt < 0) { sayAt = t; typeSay(); say(TEXT.ui.live.third); }
    sayEl.classList.toggle('blink', !cursorOn());
  }
  if (pane) {
    const pu = pane.mat.uniforms;
    pu.uT.value = t - SPU.WAIT; pu.uB.value = t - T_BANG;
    if (t - T_BANG > 1.8) disposePane();
  }
  if (snd && sndOn && live) snd.update(t, frameDt);
  // Shockwave: expands from the impact point on shatter, and from ✻ on burst
  shockAtStar = t > T_BANG;
  const ta = shockAtStar ? t - T_BANG : t - T_BURST;
  shockR = ta > 0 ? ta * (shockAtStar ? 1.25 : 1.1) : 0;
  shockA = ta > 0 ? (shockAtStar ? 1 : .7) * Math.exp(-ta / (shockAtStar ? .45 : .3)) : 0;
  // Sea light: bleeds through cracks on first knock, sunlight pours in on shatter
  const U = sea.U;
  U.uGlow.value = t < T_BURST + .03 ? .5 : .55 + .45 * Math.min(ignite, 1.75);
  // Glass rain in the light (3.2–4.6): the water round the cluster sinks to deep blue (the window overhead stays bright), one hard shaft
  // drops through the middle at 3.4 and drifts slowly across it, so the panes flash as they cross; all back to before by 4.6
  // The shaft leaves by sliding off the cluster and narrowing, so panes go dark one after another instead of all at once
  const dk = smooth01((t - 3.2) / .2) * (1 - smooth01((t - 4.35) / .4)), bk = smooth01((t - 3.31) / .245) * (1 - smooth01((t - 4.45) / .3));
  U.uGlow.value *= 1 - .72 * dk;
  if (bk > 0) {
    const c = cloudAt(t), dn = smooth01((t - 3.3) / .26), lv = smooth01((t - 4.3) / .45);
    U.uBeamP.value.set(c[0] - 55 + 110 * smooth01((t - 3.4) / .9) + 230 * lv, c[1] + 520 - 700 * dn, c[2] + 40);
    U.uBeamD.value.set(BEAM_L[0], BEAM_L[1], BEAM_L[2], 46 * (1 - .5 * smooth01((t - 4.35) / .4)));
    sea.castShadows(shards, stateArr, camera.position);
    U.uBeamF.value = 40 + 560 * smooth01((t - 3.45) / .35);
  }
  U.uBeamP.value.w = bk;
  // The lead fish domes the surface above it as it nears, and the dome falls away as its body comes through
  const ld = leadS && t > 9.3 && t < 10.3 ? pieceAt(leadS, t, domeO) : null, yr = ld ? ld.y - YS : -1e3;
  const bmp4 = (a, b, c, d) => smooth01((t - a) / (b - a)) * (1 - smooth01((t - c) / (d - c)));
  sea.setBreach(t,elapsed(t));
  if(t<6.4) U.uPilot.value.fromArray(stateArr,4*shardMat.uniforms.uGuides.value.x);
  U.uWet.value = Math.max(bmp4(9.86, 9.91, 9.97, 10.06), bmp4(10.48, 10.53, 10.6, 10.7));
  U.uDome.value.set(ld ? ld.x : 0, ld ? ld.z : 0, ld ? Math.max(.02, 30 * smooth01((yr + 190) / 150) * (1 - smooth01((yr + 40) / 70))) : 0, 58 + 112*Math.max(0,fishW(t)-9.95));
  U.uWall.value = t < ST.SPLASH ? 1 : 0;
  // Atmospheric haze: distant birds fade into sunrise haze near the sea; above the clouds air clears so the ✻ flock silhouettes crisply
  U.uHaze.value = 9000 + 41000 * smooth01((t - SK.S0) / 1.6);
  if (castOn && t > castEnd) enterSteady(true);
}

let steadyT = 0, yesT = -1;
function updateSteady(dt) {
  steadyT += dt; shardMat.uniforms.uSeams.value = 1 - .93 * smooth01((steadyT - .25) / 1.5);
  const k = Math.min(1, dt * 7);
  tilt.x += (tiltT.x - tilt.x) * k; tilt.y += (tiltT.y - tilt.y) * k;
  const Qt = qMul(qAxis(0, 1, 0, tilt.y), qAxis(1, 0, 0, tilt.x));
  tiles.forEach((T, i) => { T.lift += ((hover === i ? 1 : 0) - T.lift) * Math.min(1, dt * 9); });
  for (let i = 0; i < N; i++) {
    const s = shards[i], T = tiles[s.tile], L = T.lift;
    const v = qRot(Qt, [s.dx + (s.dx - T.cx) * .04 * L - gridC.x, s.dy + (s.dy - T.cy) * .04 * L - gridC.y, 26 * L]);
    writeState(i, gridC.x + v[0], gridC.y + v[1], v[2], 1, Qt, 1, 0, SEAM + .6 * L, 0);
  }
  stateTex.needsUpdate = true;
  ignite = 1;
}

// Going in: the tile cracks once more, the lens falls toward it, the glass parts and slides by, and its scene is all around us
const DIVE = .92, LOOK = 1.75;
const exitAct = () => (performance.now() - exitT0) / 1000, exitCast = () => POSTERS[exitTile].cast || 0;
// Seconds into the scene's own act. With nowhere to go it performs again once we are inside, full size
const performAct = () => { const a = exitAct(), again = a - exitCast() - DIVE - .12; return !exitUrl && again >= 0 ? again : a; };
let struck = false;
function updateExit() {
  // A scene that answers the click gets its moment with the grid still in place
  if (exitAct() < exitCast()) { updateSteady(frameDt); return; }
  const te = exitAct() - exitCast(), T = tiles[exitTile];
  const k = Math.min(1, te / DIVE), e = k * k * (1.9 - .9 * k), stay = !exitUrl, hold = stay ? smooth01((te - DIVE + .12) / .3) : 0, near = stay ? T.s * D / Math.min(W, H) / (1.08 + .05 * clamp01((te - DIVE) / LOOK)) : T.s * D / Math.max(W, H) * .92, d = D * Math.pow(near / D, e), aim = smooth01(k * 1.35);
  tilt.x *= .9; tilt.y *= .9;
  setCam(0, 0, d / D, T.cx * aim, T.cy * aim, 0);
  const Qt = qMul(qAxis(0, 1, 0, tilt.y), qAxis(1, 0, 0, tilt.x)), open = Math.max(0, te - .16), part = open * open;
  for (let i = 0; i < N; i++) {
    const s = shards[i];
    if (s.tile === exitTile) {
      // Each piece leaves the frame ahead of the lens: outward, and a little toward us
      const ex = s.dx - T.cx, ey = s.dy - T.cy, el = Math.hypot(ex, ey) || 1, go = part * T.s * 3.4;
      writeState(i, s.dx + ex / el * go, s.dy + ey / el * go, 6 + part * d * .9, 1, qAxis(s.ax, s.ay, s.az, s.w * part * 1.5), 1, 0, 1.5 * Math.exp(-te / .3) + .5, 0);
    } else {
      const v = qRot(Qt, [s.dx - gridC.x, s.dy - gridC.y, -90 * te * te]);
      writeState(i, gridC.x + v[0], gridC.y + v[1], v[2], 1, Qt, 1, 0, .5, clamp01(te * 1.5));
    }
  }
  stateTex.needsUpdate = true;
  roomMesh.visible = true; roomMesh.position.set(T.cx, T.cy, -1); roomMesh.scale.set(T.s * (stay ? 9 : 1), T.s * (stay ? 9 : 1), 1);
  roomMat.uniforms.uWide.value = stay ? 9 : 1; roomMat.uniforms.uDark.value = stay ? smooth01((k - .25) / .6) : 1; if (stay) roomMat.uniforms.uFlood.value.set(SITES[exitTile][2]);
  roomMat.uniforms.uCell.value.set(exitTile % 3, 2 - (exitTile / 3 | 0)); roomMat.uniforms.uK.value = k * (1 - hold);
  shardMat.uniforms.uSeams.value = 1;
  ignite = 1 + .6 * smooth01(te / .3);
  // Nowhere to go yet: look around for a moment, then the grid comes back
  if (!exitUrl) { if (!struck && performAct() > .44 && te > DIVE) { struck = true; play('boom', .5); vibrate(40); fade.style.transition = 'none'; fade.style.background = '#ffc9cf'; fade.style.opacity = '.62'; setTimeout(() => { fade.style.transition = ''; fade.style.opacity = '0'; }, 50); } if (te > DIVE + LOOK - .22) { fade.style.background = SITES[exitTile][2]; fade.style.opacity = '1'; } if (te > DIVE + LOOK) { const i = exitTile; backToGrid(); setHover(i); } return; }
  if (te > DIVE - .2) fade.style.opacity = '1';
  if (te > DIVE && !exitGone) { exitGone = true; location.href = exitUrl; backAfterDownload(exitUrl); }
}
// While the next page loads: whose it is, on its own colour
const going = $('#going');
function showGoing(i) {
  const [r, g, b] = (SITES[i][2].match(/^#(..)(..)(..)$/) || ['', '0', '0', '0']).slice(1).map(v => parseInt(v, 16));
  going.textContent = SITES[i][0]; going.append(document.createElement('i')); going.className = r * .3 + g * .59 + b * .11 > 140 ? 'on dark' : 'on';
}
function backToGrid() { fade.style.opacity = '0'; going.className = ''; cap.style.opacity = ''; mode = 'steady'; steadyT = 0; roomMesh.visible = false; resetCam(); }
// A tile that links straight to a download (a .zip) leaves the page where it is: bring the grid back once the download has started
const isDownload = u => /\.(zip|dmg|pkg)([?#]|$)/i.test(u);
function backAfterDownload(u) {
  if (isDownload(u)) setTimeout(() => { if (mode === 'exit' || mode === 'leave') { backToGrid(); const i = SITES.findIndex(s => s.includes(u)); if (i >= 0) { cap.innerHTML = TEXT.saved(SITES[i][0]); setTimeout(() => { if (mode === 'steady' && hover < 0) setCaption(-1); }, 6000); } } }, 1200);
}

function enterSteady(fromIntro) {
  stayAwake(false); idler.clear(); keep?.hide(); grip.down = grip.k = 0; if (snd) snd.grip(0);
  film.show(false); halting = false; offer.hide();
  if (fromIntro) try { localStorage.setItem(SEEN, '1'); } catch (e) {}
  buildSteady(fromIntro); yesT = fromIntro && !REDUCE ? 0 : -1;
  mode = 'steady'; steadyT = 0; ignite = 1; castOn = liqOn = sparkOn = holding = wait3 = false;
  cancel(reTimer); hideSay(); disposePane(); stopTyping();
  // Ended by itself: the burst's chord tail rings on over the grid. Skipped: everything stops now, notes already scheduled included
  if (fromIntro) { if (snd) snd.stop(); } else hush();
  comp.enabled = false; dustMat.uniforms.uShock.value = 0;
  seaOn = false;
  setFov(FOV); resetCam();
  // The new geometry owns a fresh state texture. Fill it before
  // rendering the transition frame, including a paused seek.
  updateSteady(0);
  skipBtn.hidden = true; langBtn.hidden = false;
  sndBtn.classList.remove('lead'); term.sndMsg = false; sndLabel();
  termCanvas.classList.add('gone'); uiShown(true);
  setCaption(-1); say(TEXT.ui.live.grid);
}
// Two minutes with nothing to touch: phones would dim and lock half way. The screen is kept awake while the film runs, and only then
let awake = null, awakeN = 0;
async function stayAwake(on) {
  const id = ++awakeN; try { if (!on) { const a = awake; awake = null; await a?.release(); return; }
    if (awake || document.hidden) return; const a = await navigator.wakeLock?.request('screen'); if (!a) return;
    if (id !== awakeN) { a.release(); return; } awake = a; a.addEventListener('release', () => { if (awake === a) awake = null; }); } catch (e) { /* low battery, or not allowed */ }
}
// A phone short of memory can take the picture away at any moment (the GL context is lost) and leave a black page. The nine links show at once as plain
// buttons; when it gives the context back the page starts afresh on the grid. Taken twice, it stays with the buttons
const LOST = 'bts-lost';
const cameBack = () => { try { return !!sessionStorage.getItem(LOST); } catch (e) { return false; } };
function watchContext(canvas) {
  let n = 9; try { n = +sessionStorage.getItem(LOST) || 0; } catch (e) { /* no reload then */ }
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault(); document.documentElement.classList.add('nogl'); uiShown(true); stayAwake(false); if (ac) ac.suspend().catch(() => {}); for (const b of [skipBtn, sndBtn]) b.hidden = true; keep?.hide(); hideSay();
  });
  canvas.addEventListener('webglcontextrestored', () => { if (n > 1) return; try { sessionStorage.setItem(LOST, n + 1); } catch (e) { return; } location.reload(); });
}
// Visitors who watched the whole intro once land on the grid next time (the knock-again button replays it)
const SEEN = 'bts-seen';
const seenBefore = () => { try { return localStorage.getItem(SEEN) === '1'; } catch (e) { return false; } };
// Skip works from the moment the terminal shows (and during a replay): straight to the grid, typing stopped
function skipIntro() {
  if(mode==='film') { film.close(false,true); return; }
  if (probing) { probeSkip = true; return; }
  if (mode === 'intro') enterSteady(false);
  else if (mode === 'start') {
    stopTyping();
    sndBtn.classList.remove('lead'); sndLabel(); skipBtn.hidden = true;
    imgReady.then(() => { if (mode === 'start') enterSteady(false); });
  }
}
// Screen-reader status line: the canvases are hidden from them, so the intro's beats are spoken here
const liveEl = $('#live');
const say = m => { if (liveEl) liveEl.textContent = m; };
// While the speed probe runs, a tap is held, not acted on: the probe decides first, then at most that one tap starts the intro
let probing = false, probeTap = null, probeSkip = false;
function heldInput() {
  const p = probeTap, k = probeSkip; probeTap = null; probeSkip = false;
  if (mode !== 'start') return;
  if (k) skipIntro(); else if (p) crack(...p);
}

function crack(sx, sy) {
  if (mode !== 'start' || !renderer) return;
  if (offer.open) return;
  if (probing) { probeTap = probeTap || [sx, sy]; return; }
  stopTyping();
  film.show(false);
  term.impact=performance.now();
  if (freezeAt>=0) {term.born=-3300; term.hit=1;}
  // Sound and buzz first, so the knock answers at once; the fracture and planning follow
  play('crack', .9); vibrate(30);
  setScale(probeTier().s);
  sea.bake();
  if (freezeAt >= 0) { warmStart(); warmTick(true); }
  const frozen = freezeAt >= 0;
  Object.assign(term, { typed: Q.length, think: -1, rt: RT.length, re: frozen ? RE.length : 0, cursor: true, reL: null });
  drawTerm();
  layout();
  if (termTex) termTex.dispose();
  termTex = new THREE.CanvasTexture(termCanvas);
  termTex.colorSpace = THREE.SRGBColorSpace; termTex.generateMipmaps = false; termTex.minFilter = THREE.LinearFilter;
  shardMat.uniforms.uTerm.value = termTex;
  knockP = knock1 = [sx - W / 2, H / 2 - sy];
  if (!frozen) mark(sx / W, sy / H);
  introSeed = qs.has('seed') ? +qs.get('seed') : (Math.random() * 1e9) | 0;
  buildIntro(knockP);
  dustMat.uniforms.uImpact.value.set(knockP[0], knockP[1]);
  again = seenBefore(); idler.clear(); if (!frozen) stayAwake(true);
  mode = 'intro'; tIntro = 0; simT = 0; introSpeed = 1; ignite = 0; cueI = 0; castOn = false; holding = !frozen;
  knock3 = null; wait3 = !frozen; sayAt = -1; hideSay(); disposePane(); planSeep();
  sndBtn.classList.remove('lead'); sndLabel();
  skipBtn.hidden = false; langBtn.hidden = true; term.sndMsg = false;
  say(TEXT.ui.live.intro);
  if (frozen) {
    while (tIntro < freezeAt) { const st = Math.min(1 / 120, freezeAt - tIntro); tIntro += st; simT += st * slowmo(tIntro); }
    updateIntro(false);
    introSpeed = 0;
  } else { updateIntro(true); typeRE(); }
  renderFrame();
  // The terminal stays up until the scene's own first picture is really on the glass (it can arrive a frame or two late), so nothing black shows between them
  const gone = () => { termCanvas.style.pointerEvents = ''; if (mode !== 'start') termCanvas.classList.add('gone'); };
  termCanvas.style.pointerEvents = 'none'; if (frozen) gone(); else requestAnimationFrame(() => requestAnimationFrame(gone));
}
// First knock: screen cracks and holds while the first guide appends a line; auto-shatters after a delay if no second knock
// Six places along the longest cracks where the sea finds its way through
let seepT0 = 0;
function planSeep(since = time) {
  seepT0 = since; const C = crackInfo, out = []; if (!C) return;
  // [which crack, how far along it in units of the shorter side]
  const S = Math.min(W, H); [[0, .17], [1, .30], [2, .13], [1, .12], [3, .22], [4, .20], [0, .34], [5, .26], [6, .16], [2, .28]].forEach(([n, far]) => {
    const rest = [...C.spk.keys()].filter(k => !C.main.includes(k)), k = n < 3 ? C.main[n] : rest[((n - 3) * 3 + 1) % rest.length], pl = C.spk[k];
    for (let j = 0; j < pl.length - 1; j++) {
      const a = pl[j], b = pl[j + 1], ra = Math.hypot(a[0] - C.P[0], a[1] - C.P[1]), rb = Math.hypot(b[0] - C.P[0], b[1] - C.P[1]); if (rb < far * S || ra > far * S) continue;
      const u = (far * S - ra) / Math.max(1, rb - ra), x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u;
      if (out.length < 6 && Math.abs(x) < W / 2 - 20 && y > -H / 2 + 70 && y < H / 2 - 40 && !out.some(o => Math.abs(o[0] - x) < 26)) out.push([x, y]);
      break;
    }
  });
  comp.uniforms.uSeep.value.forEach((v, i) => { const o = out[i]; o ? v.set((o[0] + W / 2) / H, o[1] / H + .5, .22 + .24 * i, Math.abs(Math.sin(i * 7.7 + 1.3))) : v.set(0, 0, 1e9, 0); });
}
function typeRE() {
  [820, 1500, 2050, 2900, 3500].forEach((ms, i) => later(() => { if (holding) play('drip', .16 + .05 * (i % 3)); }, ms));
  let i = 0;
  const step = () => {
    if (!holding) return;
    term.re = ++i; drawTerm(); termTex.needsUpdate = true;
    reTimer = i < RE.length ? later(step, beat(RE[i - 1], 300, 70, 70)) : later(() => release(knockP), 2400);
  };
  reTimer = later(step, 450);
}
function release(P) {
  if (!holding) return;
  holding = false; cancel(reTimer);
  if (term.hit<1) { term.hit=1; drawTerm(); termTex.needsUpdate=true; }
  // Sound and buzz first, then the planning
  play('crack', 1); vibrate(40);
  knockP = P;
  aimBurst(P);
  dustMat.uniforms.uImpact.value.set(P[0], P[1]);
}

// ———————————————— Third knock: time freezes before the black hole, the guides type a line; knocking cracks and shatters the void like glass, leading into the burst ————————————————
const sayEl = $('#say');
function typeSay() {
  const line = sndOn ? TEXT.say : TEXT.silent;
  let i = 0;
  // The whole line is laid out from the start (the untyped rest invisible), so typing never slides the line sideways or rewraps it
  sayEl.innerHTML = '<b>●</b><span></span><i></i><u></u>'; sayEl.classList.remove('soft'); sayEl.classList.add('on');
  const sp = sayEl.querySelector('span'), rest = sayEl.querySelector('u');
  rest.textContent = line;
  const step = () => {
    if (knock3 || mode !== 'intro') return;
    sp.textContent = line.slice(0, ++i); rest.textContent = line.slice(i);
    // If no knock within 3s after typing finishes, auto-crack from the ✻ speck
    sayTimer = i < line.length ? later(step, beat(line[i - 1], 380, 52, 52)) : later(() => knockThird(null), 3200);
  };
  sayTimer = later(step, 260);
}
// Two things to find out, each said once a playing and only to someone who has not found it yet: in the dark water, that the glass answers;
// as the birds burst out of the sea, that time can be held
const HINTS = [[1, 12.1, 14, 15.6], [2, 36.6, 38.5, 40.4]]; HINTS.push(MAIL ? [3, 16.9, 18.4, 20.4] : [4, 22.7, 23.4, 24.9]);
let nudge = 0; const hinted = new Set();
function nudgeAt(sec) {
  for (const [id, a, b, off] of HINTS) if (!hinted.has(id) && sec > a && sec < b) { hinted.add(id); nudge = id; sayEl.textContent = id === 3 ? TEXT.mail.hint : id === 4 ? TEXT.nudge[2] : TEXT.nudge[id - 1]; sayEl.classList.add('soft', 'on'); }
  if (nudge) { const [, a, , off] = HINTS.find(h => h[0] === nudge); if (sec > off || sec < a) hint(nudge); }
}
// Found out: no need to say it, or to go on saying it
function hint(id) { hinted.add(id); if (nudge === id) { nudge = 0; sayEl.classList.remove('on'); } }
function hideSay() { cancel(sayTimer); sayEl.classList.remove('on'); }
// Default knock target is the remaining speck of ✻ (for auto-crack or Enter key)
function speckP() { if (elapsed(tIntro) > INSIDE.FILL) return inside.scar().slice(); v3.copy(rimPoint()).project(camera); return [v3.x * W / 2, v3.y * H / 2]; }
// Any other moment of the film: the glass rings, a small star of cracks shows and heals, and what is behind it jumps
function pokeGlass(x, y, own) {
  if (REDUCE || knock3 || tIntro < .9 || !seaOn) return;
  hint(1); if (elapsed(tIntro) > 21.3) hint(4);
  poke(x / W * 2 - 1, 1 - y / H * 2, W / H); if (!own) { play('crack', .28); vibrate(10); } if (snd && sndOn) { const s = elapsed(tIntro); snd.poke(x / W * 2 - 1, 1 - y / H, s); if (s > 79.8 && s < 82.6) snd.answer(2, .42); }
}
function knockThird(P, live = true) {
  if (mode !== 'intro' || knock3 || holding || tIntro < SPU.FREEZE) return;
  // The finger lands on the other side of the same glass, so it breaks exactly where it was touched. Left alone, it gives at the old scar
  knock3 = P || speckP(); wait3 = false;
  // Time froze at FREEZE but the glass only starts to crack at WAIT: a knock that lands in between skips ahead (the frame is identical), so the crack answers at once
  if (live && tIntro < SPU.WAIT) { simT += simAt(SPU.WAIT) - simAt(tIntro); tIntro = SPU.WAIT; }
  hideSay();
  buildPane(knock3);
  if (live) { play('crack', 1); vibrate(40); }
}
// Glass: same cobweb fracture as opening. Each shard is triangle-fanned with aE = (center weight, center-to-edge dist); their product gives pixel distance to the crack
const PANE_THICKNESS = 4.5;
const PANE_VS = `
attribute vec2 aC; attribute vec2 aE; attribute vec4 aR; attribute float aK; attribute vec4 aV; attribute vec2 aVK;
uniform float uT, uB; uniform vec2 uP, uWH;
varying vec3 vNormal; varying float vSide; varying vec2 vUv, vP; varying vec3 vFacet; varying float vE, vB, vS, vK; varying vec4 vV; varying vec2 vVK;
vec3 rot(vec3 v, vec3 k, float a){ float c = cos(a), s = sin(a); return v * c + cross(k, v) * s + k * dot(k, v) * (1. - c); }
void main(){
  float dist = length(aC - uP), near = exp(-dist / 320.), tb = uB - dist / 3060. - .044*aR.x;
  vec3 p = vec3(position.xy - aC, position.z);
  vec2 edge = aV.zw - aV.xy;
  vSide = aE.y < 0. ? 1. : 0.;
  vNormal = vSide > .5 ? normalize(vec3(edge.y,-edge.x,0.)) : vec3(0.,0.,1.);
  vB = max(tb, 0.);
  // Light pressing from behind: pieces round the ✻ heart bulge toward the lens before the burst
  p.z += 26. * exp(-dist / 160.) * smoothstep(.1, .28, uT) * (1. - smoothstep(0., .05, uB));
  // Shatter: shards near the impact fly first, tumbling toward the camera and outward
  if (tb > 0.) {
    vec3 spin = normalize(aR.xyz - .5);
    float turn = (aR.w - .5) * 21. * tb;
    p = rot(p, spin, turn);
    vNormal = rot(vNormal, spin, turn);
    p.xy += (aC - uP) / max(dist, 1.) * (176. + 651. * near) * tb * (1. + 1.2 * tb);
    p.z += (324. + 946. * near) * tb * (.64 + .85*aR.z + 2.8 * tb);
  }
  p.xy += aC;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
  // Once the crack passes, offset each shard's UV by a few pixels and tweak brightness so the break feels real
  float k = smoothstep(0., .1, uT - dist / 2400.);
  vec2 axis=aR.xy-.5;
  float angle=(aR.w-.5)*(.13*k+3.9*vB);
  vec2 tip=position.xy-aC;
  vFacet=vec3(axis*k,angle);
  vUv=(position.xy+axis*(17.*k+390.*vB)+angle*vec2(-tip.y,tip.x))/uWH+.5;
  vS = 1. + (aR.z - .5) * .58 * k;
  vP = position.xy;
  vE = vSide > .5 ? -position.z : aE.x * aE.y;
  vK = aK; vV = aV; vVK = aVK;
}`;
const PANE_FS = `
uniform sampler2D uImg, uPosters; uniform float uT, uB; uniform vec2 uP;
varying vec3 vNormal; varying float vSide; varying vec2 vUv, vP; varying vec3 vFacet; varying float vE, vB, vS, vK; varying vec4 vV; varying vec2 vVK;
// One crack seen as a slit of light: tier 0 main crack, 1 other spoke, 2 ring; e = pixel distance to it, d = distance from the impact
// Speeds (px/s) let a main crack take about 0.2 s to reach the screen edge on a phone, so it is seen running out, not standing there whole in one frame
vec3 slit(float tier, float e, float d, float pr){
  if (tier > 2.5) return vec3(0.);
  float t0 = tier < .5 ? 0. : tier < 1.5 ? .07 : .13, sp = tier < .5 ? 2600. : tier < 1.5 ? 2400. : 2200.;
  float kk = smoothstep(0., .025, uT - t0 - d / sp), near = exp(-d / (tier < .5 ? 520. : 260.));
  float w = .15 + (tier < .5 ? 1.72 : tier < 1.5 ? .69 : .37) * near * (1. + .4 * pr);
  float amp = (tier < .5 ? 1.45 : tier < 1.5 ? .48 : .19) * (.1 + .9 * near), hal = 2. + (tier < .5 ? 5. : 2.5) * near * (1. + pr);
  return mix(vec3(1., .7, .36), vec3(1., .95, .86), near) * kk * amp * (exp(-e * e / (w * w)) * 1.3 + exp(-e / hal) * .3 * (1. + pr));
}
void main(){
  float d = length(vP - uP);
  // At the burst: cracks thin gold lines flaring brighter as shards fly off (as before)
  float k = smoothstep(0., .03, uT - d / 2400.), line = exp(-vE * vE * 1.3) * k, glow = exp(-vE / 7.) * k;
  vec2 shift=vFacet.xy*(.014+.27*vB);
  float bevel = exp(-vE*.51)*k;
  vec3 img=texture2D(uImg,vUv+shift*bevel).rgb*vS;
  float sheen=pow(max(0.,cos(vFacet.z*5.+vFacet.x*7.)),10.);
  vec2 peek=clamp(vUv+vFacet.xy*(.15+.86*vB),.001,.999);
  vec3 reflection=texture2D(uPosters,peek).rgb;
  img+=sqrt(max(vec3(0.),reflection))*smoothstep(.01,.12,vB)*(.16+.61*sheen);
  float edge=mix(.19,1.,sheen)*(.9+.8*vFacet.y);
  // Each piece tips and takes a plain wash of the light in there, warm from the lamp or cool from the words (a flipped copy of the picture lay here: a second face, and a second set of letters the right way round)
  img+=mix(vec3(.07,.13,.17),vec3(.34,.20,.10),smoothstep(-.6,.6,vFacet.x-vFacet.y*.5))*(.55+.45*vUv.y)*k*(.05+sheen*.62);
  vec3 old=img+vec3(1.,.78,.43)*(line*1.33+glow*.19)*edge*(1.+2.1*smoothstep(0.,.12,vB));
  // The image leaves the glass as it pitches away from the lens.
  // The cut faces carry the backlight between two polished rims.
  if (vB > 0. || vSide > .5) {
    vec3 n = normalize(vNormal);
    vec3 light = normalize(vec3(uP - vP, -110.));
    float hot = abs(dot(n,light));
    float rake = pow(1.-abs(n.z),3.);
    vec2 reflected = vUv + n.xy*n.z*.93;
    vec3 band = texture2D(uImg,1.-abs(mod(reflected,2.)-1.)).rgb;
    float open = smoothstep(0.,.13,vB);
    vec3 fire = vec3(1.,.71,.43) * (.36+.64*exp(-d/275.));
    if (vSide > .5) {
      float lip = exp(-min(vE,${PANE_THICKNESS}-vE)*2.8);
      vec3 edgeLight = fire*(.12+hot*hot+lip*.86) + band.bgr*.55;
      gl_FragColor = vec4(edgeLight,1.);
      return;
    }
    vec3 flare = fire * (.21 + .43*hot*hot + .36*rake);
    vec3 glass = band*(.22+.6*rake) + reflection*.25 + flare;
    old = mix(old,glass,open*.85) + fire*open*bevel*(.22+1.15*hot);
  }
  // Before the burst, light presses out from behind the ✻ heart: 3–4 main cracks (vK 0) shoot out first, the other spokes (1)
  // and then the rings (2) follow in two beats; each crack is a slit of light, white and wide at the heart, a faint hairline far out
  // Each pixel only knows its own shard edge, so a spoke's light would break where a ring meets it: corners on a spoke add a round cap
  float pr = smoothstep(.04, .3, uT);
  vec3 sl = max(slit(vK, vE, d, pr), max(slit(vVK.x, length(vP - vV.xy), d, pr), slit(vVK.y, length(vP - vV.zw), d, pr)));
  vec3 press = sl*(.69+.42*edge) + vec3(1., .78, .5) * pr * (.55 * exp(-d / 45.) + .25 * exp(-d / 150.));
  vec3 nw = img * (1. + 1.83 * pr * exp(-d / 200.)) + press;
  // The light does not go out in the frame where the pieces let go: it hands over to the burst behind them
  gl_FragColor = vec4(mix(nw, old + (press + img * 1.83 * pr * exp(-d / 200.)) * (1. - smoothstep(.02, .16, uB)), smoothstep(0., .05, uB)), 1.);
}`;
const v2b = new THREE.Vector2();
function buildPane(P) {
  disposePane();
  const polys = fracture(P, mulberry32(1234)), rng = mulberry32(77);
  let nv = 0; polys.forEach(q => { nv += q.length * 12; });
  const pos = new Float32Array(nv * 3), aC = new Float32Array(nv * 2), aE = new Float32Array(nv * 2), aR = new Float32Array(nv * 4), aK = new Float32Array(nv), aV = new Float32Array(nv * 4), aVK = new Float32Array(nv * 2);
  // Sort crack edges for the light-pressing reveal: spokes (edges pointing at the impact) vs rings; 4 spread-out spokes are the main cracks
  const spk = [];
  polys.forEach(q => q.forEach(v => { if (Math.hypot(v[0] - P[0], v[1] - P[1]) > 1) return; q.forEach(u => { const r = Math.hypot(u[0] - P[0], u[1] - P[1]); if (r > 1) spk.push(Math.atan2(u[1] - P[1], u[0] - P[0])); }); }));
  const ua = [...new Set(spk.map(a => a.toFixed(4)))].map(Number).sort((a, b) => a - b), n0 = ua.length;
  const mainA = n0 ? [.04, .37, .7].map(f => ua[Math.floor(f * n0) % n0]) : [];
  const adiff = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  const edgeK = (a, b) => {
    const mx = (a[0] + b[0]) / 2 - P[0], my = (a[1] + b[1]) / 2 - P[1], ml = Math.hypot(mx, my) || 1, ex = b[0] - a[0], ey = b[1] - a[1];
    if (Math.abs(mx * ex + my * ey) / (ml * (Math.hypot(ex, ey) || 1)) < .72) return 2;
    const ma = Math.atan2(my, mx);
    let best = 9, bi = -1; ua.forEach((s, i) => { const dd = adiff(s, ma); if (dd < best) { best = dd; bi = i; } });
    return bi >= 0 && mainA.includes(ua[bi]) ? 0 : 1;
  };
  // Lowest spoke tier through each corner (3 = on no spoke), for the round caps
  const vkey = v => v[0].toFixed(2) + ',' + v[1].toFixed(2), vt = new Map();
  polys.forEach(q => q.forEach((a, k) => { const b = q[(k + 1) % q.length], e = edgeK(a, b); if (e < 2) [a, b].forEach(v => vt.set(vkey(v), Math.min(vt.get(vkey(v)) ?? 3, e))); }));
  let o = 0;
  polys.forEach(poly => {
    const [, cx, cy] = areaC(poly), r4 = [rng(), rng(), rng(), rng()];
    for (let k = 0; k < poly.length; k++) {
      const a = poly[k], b = poly[(k + 1) % poly.length], ex = b[0] - a[0], ey = b[1] - a[1], el = Math.hypot(ex, ey) || 1;
      const apo = Math.abs((cx - a[0]) * ey - (cy - a[1]) * ex) / el, ek = edgeK(a, b);
      // All twelve vertices bordering this cut share the same crack tips.
      const ends = [a[0], a[1], b[0], b[1]], ka = vt.get(vkey(a)) ?? 3, kb = vt.get(vkey(b)) ?? 3;
      const put = (x, y, z, e, h) => {
        pos[o * 3 + 2] = z;
        pos[o * 3] = x; pos[o * 3 + 1] = y; aC[o * 2] = cx; aC[o * 2 + 1] = cy; aE[o * 2] = e; aE[o * 2 + 1] = h; aR.set(r4, o * 4); aK[o] = ek;
        aV.set(ends, o * 4); aVK[o * 2] = ka; aVK[o * 2 + 1] = kb; o++;
      };
      for (const z of [0, -PANE_THICKNESS]) {
        put(cx, cy, z, 1, apo);
        put(a[0], a[1], z, 0, apo);
        put(b[0], b[1], z, 0, apo);
      }
      put(a[0], a[1], 0, 0, -1);
      put(b[0], b[1], 0, 0, -1);
      put(b[0], b[1], -PANE_THICKNESS, 0, -1);
      put(b[0], b[1], -PANE_THICKNESS, 0, -1);
      put(a[0], a[1], -PANE_THICKNESS, 0, -1);
      put(a[0], a[1], 0, 0, -1);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aC', new THREE.BufferAttribute(aC, 2));
  g.setAttribute('aE', new THREE.BufferAttribute(aE, 2)); g.setAttribute('aR', new THREE.BufferAttribute(aR, 4)); g.setAttribute('aK', new THREE.BufferAttribute(aK, 1));
  g.setAttribute('aV', new THREE.BufferAttribute(aV, 4)); g.setAttribute('aVK', new THREE.BufferAttribute(aVK, 2));
  renderer.getDrawingBufferSize(v2b);
  const tex = new THREE.FramebufferTexture(v2b.x, v2b.y); tex.minFilter = tex.magFilter = THREE.LinearFilter;
  const mat = paneMat(tex, P);
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false;
  const sc = new THREE.Scene(); sc.add(mesh);
  if (!paneCam) paneCam = new THREE.PerspectiveCamera(FOV, W / H, 1, 20000);
  paneCam.aspect = W / H; paneCam.position.set(0, 0, D); paneCam.lookAt(0, 0, 0); paneCam.updateProjectionMatrix();
  pane = { sc, mesh, mat, tex, cap: false };
}
function paneMat(tex, P) {
  return new THREE.ShaderMaterial({
    uniforms: { uImg: { value: tex }, uPosters: {value:atlasTex}, uT: { value: 0 }, uB: { value: -1 }, uP: { value: new THREE.Vector2(P[0], P[1]) }, uWH: { value: new THREE.Vector2(W, H) } },
    vertexShader: PANE_VS, fragmentShader: PANE_FS, side: THREE.DoubleSide,
  });
}
function disposePane() { if (!pane) return; pane.mesh.geometry.dispose(); pane.mat.dispose(); pane.tex.dispose(); pane = null; }

// ———————————————— Audio (off by default; button placed at bottom center on entry to prompt enabling sound) ————————————————
let ac = null, sndOn = false, snd = null, fxBus = null, outG = null, sufT = 0, frameDt = 1 / 60;
const buf = {};
// One-shots share a limiter so a boom stacked on a shatter never clips
function newFxBus() {
  fxBus = ac.createDynamicsCompressor(); fxBus.threshold.value = -8; fxBus.knee.value = 4; fxBus.ratio.value = 10; fxBus.attack.value = .002; fxBus.release.value = .15;
  fxBus.connect(outG);
}
// Skipping with sound on: cut the intro's sounds and the one-shots still ringing (old limiter unplugged), sound stays on for the grid
function hush() {
  if (!ac) return;
  if (snd) snd.stop(true);
  const old = fxBus, g = ac.createGain();
  old.disconnect(); old.connect(g).connect(outG); g.gain.setTargetAtTime(0, ac.currentTime, .015); setTimeout(() => g.disconnect(), 200);
  newFxBus();
}
function initAudio() {
  // An iPhone with its side switch on silent would play none of this; it was turned on by hand, so it is meant to be heard, like a video
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* as before */ }
  ac = new (window.AudioContext || window.webkitAudioContext)();
  // Everything goes out through one gain, so muting silences beds, one-shots and notes already scheduled alike
  outG = ac.createGain(); lastStage(outG);
  newFxBus();
  try {
    const mk = makeSfx(ac);
    buf.crack = mk.crack();
    ['drip', 'shatter', 'ignite', 'boom'].forEach((k, i) => setTimeout(() => { try { buf[k] = mk[k](); } catch (e) { /* that one-shot stays silent */ } }, 30 * (i + 1)));
  } catch (e) { /* one-shots stay silent */ }
  snd = createSound(ac, outG, paceDur);
  [0, 1, 2].forEach(b => setTimeout(() => { try { snd.warm(b); } catch (e) { /* rendered when first played */ } }, 120 + 40 * b));
}
// The burst stacks a boom, glass and a chord on one instant: a limiter keeps the sum from clipping
function lastStage(g) {
  const l = ac.createDynamicsCompressor(); l.threshold.value = -5; l.knee.value = 4; l.ratio.value = 20; l.attack.value = .001; l.release.value = .12;
  g.connect(l).connect(ac.destination);
}
const sndLabel = () => {
  const t = TEXT.sound;
  sndBtn.textContent = sndBtn.classList.contains('lead') ? (sndOn ? t.leadOn : t.lead) : sndOn ? t.on : t.off;
};
function play(n, gain) {
  if (!sndOn || !ac || !buf[n]) return;
  const s = ac.createBufferSource(), g = ac.createGain();
  s.buffer = buf[n]; g.gain.value = gain; s.connect(g).connect(fxBus); s.start();
}
const NOTES = [587, 740, 880, 988, 1175, 1319, 1480, 1760, 2349];   // D major, five notes: home
function tileDone(i, k = 0) {
  if (!k) vibrate(8);
  if (!sndOn || !ac) return;
  const t0 = ac.currentTime + .055 * k, g = ac.createGain();
  g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(.08, t0 + .005); g.gain.exponentialRampToValueAtTime(.0001, t0 + 1.1);
  g.connect(outG);
  [[1, 1], [2.76, .35], [5.4, .12]].forEach(([m, v]) => {
    const o = ac.createOscillator(), og = ac.createGain();
    o.frequency.value = NOTES[i] * m; og.gain.value = v; o.connect(og).connect(g); o.start(t0); o.stop(t0 + 1.2);
  });
}
const vibrate = ms => { deaf(ms + 140, 'shake'); if (navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate(ms); };
sndBtn.addEventListener('click', async () => {
  if (!ac) initAudio();
  sndOn = !sndOn;
  clearTimeout(sufT);
  const n = ac.currentTime;
  outG.gain.cancelScheduledValues(n); outG.gain.setTargetAtTime(sndOn ? 1 : 0, n, .03);
  if (sndOn) { try { await ac.resume(); } catch (e) { /* ignore */ } } else {
    if (snd) snd.stop();
    // Once faded out, suspend the whole context: no CPU, nothing left ringing
    sufT = setTimeout(() => { if (!sndOn) ac.suspend().catch(() => {}); }, 300);
  }
  // Before the first knock the big centered button could pass for the thing to knock: once sound is on it moves to the corner
  // and a line on the terminal (part of the canvas, so tapping it knocks) says to knock the screen
  if (sndOn && sndBtn.classList.contains('lead')) { sndBtn.classList.remove('lead'); term.sndMsg = true; if (mode === 'start') drawTerm(); }
  else if (!sndOn && term.sndMsg) { term.sndMsg = false; if (mode === 'start') drawTerm(); }
  sndLabel();
  sndBtn.setAttribute('aria-pressed', String(sndOn));
});
// A hidden page holds still: the audio clock and the story timers pause (frames stop by themselves), and the frame clock restarts on return
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { pauseTimers(); if (ac && sndOn) { clearTimeout(sufT); ac.suspend().catch(() => {}); } }
  else { last = performance.now(); if (offer.open && mode === 'intro') return; if (mode === 'intro') stayAwake(true); resumeTimers(); wakeSound(); }
});

// ———————————————— Interaction ————————————————
function setCaption(i) {
  if (i < 0) {
    cap.innerHTML = TEXT.pick[HOVER ? 0 : 1];
    if (MAIL) { const m = document.createElement('small'); m.textContent = TEXT.mail.after; cap.replaceChildren(TEXT.mail.got(MAIL), m); }   // whoever skipped the film still gets their line
    return;
  }
  const [n, d] = SITES[i];
  cap.innerHTML = `<i>❯</i> <b>${i + 1} ${n}</b><small>${d}</small>`;
}
function setHover(i) { hover = i; if (mode === 'steady') setCaption(i); }
function startExit(i, url) {
  mode = 'exit'; cap.style.opacity = '0'; exitTile = i; exitUrl = url; exitT0 = performance.now(); exitGone = struck = false; hover = -1;
  fade.style.background = SITES[i][2]; if (url) showGoing(i);
  const wait = 1000 * exitCast(); setTimeout(() => { play('shatter', .45); vibrate(18); }, wait); if (wait) play('ignite', .5);
}
function activate(i) {
  if (mode !== 'steady') return;
  const url = links[i].href;
  if (REDUCE && !url) { setHover(i); return; }
  // Reduced motion: no tile bursting toward the lens, just a short fade in the tile's colour, then go
  if (REDUCE) {
    mode = 'leave'; hover = -1;
    fade.style.background = SITES[i][2]; fade.style.opacity = '1'; if (links[i].href) showGoing(i);
    setTimeout(() => { location.href = links[i].href; backAfterDownload(links[i].href); }, 240);
    return;
  }
  startExit(i, url);
}

// Knock on the bare glass between the tiles: one of them comes to where you knocked, on their side of it, and knocks back. The fourth time, all three
let heyT = -1, heys = 0, heyEnd = 4;
// Left alone, one of them gets curious: comes up to an empty stretch of glass and knocks on yours. Three or four times at most, further and further apart
let cameT = -1e9, stillT = 0, cames = 0;
for (const k of ['pointermove', 'pointerdown', 'keydown']) addEventListener(k, () => { stillT = performance.now(); }, { passive: true, capture: true });
function comeAndKnock(now) {
  if (REDUCE || steadyT < 9 || heyT >= 0 || cames > 3 || document.hidden || now - Math.max(stillT, cameT) < 11000 + 14000 * cames) return;
  const u = bgMat.uniforms, i = cames++ % 3, low = Math.max(...tiles.map(T => H / 2 - T.y0)), left = Math.min(...tiles.map(T => T.x0 + W / 2)), side = i % 2 ? .3 : .7;
  const [x, y] = left > 150 ? [cames % 2 ? W - left / 2 : left / 2, H * (.45 + .12 * i)] : [W * side, Math.min(H - 64, (low + 96 + H) / 2)];
  if (left <= 150 && H - low < 190) return;
  setBeats(PAIR); heyEnd = 4; u.uHey.value.set(-9999, -9999, 0); heyT = cameT = now;
  u.uBack.value.forEach((v, j) => v.set(x, y, j === i ? .45 : 0));
  if (snd && sndOn) snd.answer(i, .45);
}
// A second window of this page (nextdoor.js). What is knocked there runs in from that side; the three come to the edge nearest to it and knock back through the wall
let door = null;
function throughTheWall(x, y, beats, reply) {
  if (REDUCE || steadyT < 1) return;
  const u = bgMat.uniforms, now = performance.now(), ex = Math.min(W - 46, Math.max(46, x)), ey = Math.min(H - 60, Math.max(60, y)), way = Math.min(1.6, Math.hypot(x - W / 2, y - H / 2) / 560);
  u.uFar.value = 1; u.uHey.value.set(x, y, 0); heyT = cameT = now; heyEnd = 4; u.uBack.value.forEach(v => { v.z = 0; });
  setTimeout(() => { if (mode === 'steady') { play('crack', .22); vibrate(8); } }, way * 600);
  if (reply) return;
  // They stand in a row along the wall, clear of the tiles
  const side = Math.abs(x - W / 2) / W > Math.abs(y - H / 2) / H, wait = way + .55; setBeats(beats); heyEnd = wait + beats.at(-1) + 2.6;
  u.uBack.value.forEach((v, i) => side ? v.set(ex, Math.min(H - 60, Math.max(60, H * (.32 + .18 * i))), wait + .05 * i) : v.set(W * (.3 + .2 * i), ey, wait + .05 * i));
  setTimeout(() => { if (mode === 'steady') { if (snd && sndOn) snd.echo(3, 0, beats); door?.knock(ex, ey, beats, true); } }, wait * 1000);
}
function openDoor() {
  door = nextDoor({ alive: () => mode === 'steady' && !document.hidden && !REDUCE, tiles: () => tiles.map(T => [T.x0 + W / 2, H / 2 - T.y0 - T.s, T.s]), onKnock: throughTheWall, onType: s => crowd?.type(s),
    onMeet: () => { if (steadyT < 3) return false; if (hover < 0) { cap.innerHTML = TEXT.nextdoor; setTimeout(() => { if (mode === 'steady' && hover < 0) setCaption(-1); }, 7000); } return true; } });
}
// On a day like that everybody behind there is typing the same thing: letter by letter, held a while, wiped
const GREET = greeting(); let greeted = 0;
function wellWish() {
  if (!GREET || greeted < 0 || REDUCE) return;
  const L = [...GREET], t = steadyT - 5.4 - (BEATS ? 5 : 0); if (t < 0) return;
  if (document.documentElement.classList.contains('writing')) { greeted = -1; return; }
  const n = t > 9 ? -1 : Math.min(L.length, 1 + Math.floor(t / .24)); if (n === greeted) return;
  greeted = n; crowd?.type(n < 0 ? null : L.slice(0, n).join(''));
}
// Whoever sent the line knocked as well: once everybody has settled, the three knock it on your glass just as it was knocked
let brought = !BEATS;
function bringKnock(now) {
  if (brought || REDUCE || steadyT < 5.2 || heyT >= 0 || document.hidden) return;
  brought = true; const u = bgMat.uniforms, tall = H > W, y = Math.min(H - 60, Math.max(...tiles.map(T => H / 2 - T.y0)) + 130), wait = .3;
  setBeats(BEATS); heyEnd = wait + BEATS.at(-1) + 2.6; u.uHey.value.set(-9999, -9999, 0); heyT = cameT = now;
  u.uBack.value.forEach((v, i) => tall ? v.set(W * (.2 + .3 * i), y, wait) : v.set(Math.max(60, W * .08), H * (.43 + .21 * i), wait));
  if (hover < 0) { const m = cap.querySelector('small'); if (m) m.textContent = TEXT.mail.knocked; }
  BEATS.forEach(b => setTimeout(() => { if (mode === 'steady') vibrate(14); }, (wait + b) * 1000));
  if (snd && sndOn) snd.echo(3, wait, BEATS);
}
// Knock a rhythm and they knock the same rhythm back. The old one that asks for two more gets its two, from all three of them
let taps = [], tapTimer = 0, told = false;
const PAIR = [0, .36];
function setBeats(list) { const u = bgMat.uniforms; u.uBeats.value = list.length; list.forEach((v, i) => { u.uBeat.value[i] = v; }); }
let backTold = false;
function knockOnGlass(x, y, own) {
  if (REDUCE) return;
  const now = performance.now(), u = bgMat.uniforms;
  if (taps.length && now - taps[taps.length - 1] > 700 || taps.length > 7) taps = [];
  taps.push(now); u.uFar.value = 0; u.uHey.value.set(x, y, 0); heyT = now; heyEnd = 4; u.uBack.value.forEach(v => { v.z = 0; });
  if (!own) { play('crack', taps.length > 1 ? .34 : .5); vibrate(14); }
  if (taps.length === 1 && snd && sndOn) snd.crowd(x / W * 2 - 1);
  clearTimeout(tapTimer); tapTimer = setTimeout(() => {
    if (mode === 'steady') { if (door?.near) { door.knock(x, y, taps.map(v => (v - taps[0]) / 1000)); heyEnd = 3; } else answerKnock(x, y); }   // with somebody next door the answer comes from there
    taps = [];
  }, 640);
}
function answerKnock(x, y) {
  const u = bgMat.uniforms, beats = taps.map(v => (v - taps[0]) / 1000), n = beats.length, q = beats[n - 1] / 3;
  // Answering one who knocked first brings all of them
  const answered = performance.now() - cameT < 7000, asks = n === 5 && [1, 1.5, 2].every((v, i) => Math.abs(beats[i + 1] / q - v) < .24);
  const who = answered || asks ? 3 : heys++ % (n > 1 ? 3 : 4), reply = asks ? [0, q] : n > 1 ? beats : PAIR, lead = asks ? Math.max(.34, 2 * q - .64) : n > 1 ? .42 : .36;
  const wait = (performance.now() - heyT) / 1000 + lead, step = asks || n > 1 ? 0 : .16, bottom = Math.max(...tiles.map(T => H / 2 - T.y0)), tall = H > W;
  const by = v => Math.min(H - 60, Math.max(60, v)), bx = v => Math.min(W - 50, Math.max(50, v));
  // Across from the knock, clear of the tiles and of the words
  const side = Math.abs(W - 2 * x) < 170 ? (x > W / 2 ? x - 120 : x + 120) : W - x;
  setBeats(reply); heyEnd = wait + reply[reply.length - 1] + 2.6;
  u.uBack.value.forEach((v, i) => {
    if (who < 3) v.set(bx(side), by(y + (tall ? 0 : 16)), i === who ? wait : 0);
    else if (tall) v.set(W * (.2 + .3 * i), by(y > H / 2 ? Math.max(y, bottom + 130) : y), wait + step * i);
    else v.set(bx(W - x), H * (.43 + .21 * i), wait + step * i);
  });
  // Told once, after the first single knock has been answered
  if (n === 1 && !told) { told = true; setTimeout(() => { if (mode === 'steady' && hover < 0) { cap.innerHTML = TEXT.rhythm; setTimeout(() => { if (mode === 'steady' && hover < 0) setCaption(-1); }, 6000); } }, 1500); }
  if (snd && sndOn) { n > 1 ? snd.echo(who, lead, reply) : snd.answer(who, lead); setTimeout(() => deaf((reply.at(-1) + 3 * step + .5) * 1000, 'sound'), lead * 1000 - 60); }   // its own answer, out of the speakers, is no knock
}

if (renderer) {
  links.forEach((a, i) => {
    a.addEventListener('mouseenter', () => setHover(i));
    a.addEventListener('mouseleave', () => setHover(-1));
    a.addEventListener('focus', () => setHover(i));
    a.addEventListener('blur', () => setHover(-1));
    a.addEventListener('keydown', e => { if (!a.href && (e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); e.stopPropagation(); activate(i); } });
    // Plain clicks play the exit; Cmd/Ctrl/Shift/Alt clicks (new tab, new window, download) are left to the browser
    a.addEventListener('click', e => {
      if (document.documentElement.classList.contains('nogl')) return;   // plain links while there is no picture
      if (noClick) { noClick = false; e.preventDefault(); return; }
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault(); activate(i);
    });
  });
  // Touch: a quick tap opens a tile as before. Pressing and holding, or sliding a finger across the grid, shows that tile's
  // name and line and lifts it instead, and it stays shown after letting go, so a phone can read a tile before opening it
  let press = null, noClick = false;
  const tileAt = (x, y) => { const el = document.elementFromPoint(x, y); return el ? links.indexOf(el.closest('.grid a')) : -1; };
  gridEl.addEventListener('pointerdown', e => {
    noClick = false;
    if (e.pointerType === 'mouse' || !e.isPrimary || mode !== 'steady') return;
    const i = tileAt(e.clientX, e.clientY);
    press = { i, x: e.clientX, y: e.clientY, peek: false };
    press.h = setTimeout(() => { if (press && !press.peek) { press.peek = true; setHover(press.i); vibrate(8); } }, 350);
  });
  addEventListener('pointermove', e => {
    if (!press || !e.isPrimary) return;
    if (!press.peek && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 12) { press.peek = true; clearTimeout(press.h); setHover(press.i); }
    const i = tileAt(e.clientX, e.clientY);
    if (press.peek && i >= 0 && i !== hover) { setHover(i); vibrate(5); }
  }, { passive: true });
  // The click that follows a held or slid press is swallowed (some browsers send none after a long press, hence the timeout)
  const endPress = e => { if (!press || !e.isPrimary) return; clearTimeout(press.h); noClick = press.peek; press = null; if (noClick) setTimeout(() => { noClick = false; }, 500); };
  addEventListener('pointerup', endPress); addEventListener('pointercancel', endPress);
  // A long press would otherwise open the link menu (open in new tab, copy link) over the grid
  gridEl.addEventListener('contextmenu', e => { if (press) e.preventDefault(); });
  // A tap off the tiles puts the caption back to the hint
  addEventListener('pointerdown', e => { if (mode === 'steady' && e.pointerType !== 'mouse' && e.isPrimary && !e.target.closest('.grid a, button')) setHover(-1); });
  addEventListener('pointerdown', e => { if (mode === 'steady' && steadyT > .6 && e.isPrimary && e.button === 0 && !e.target.closest('.grid a, button, a, #post')) knockOnGlass(e.clientX, e.clientY); });
  // Only the primary pointer's main button knocks: a second finger or a right click does nothing
  termCanvas.addEventListener('pointerdown', e => { if (e.isPrimary && e.button === 0) crack(e.clientX, e.clientY); });
  addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0 || mode !== 'intro' || e.target === termCanvas || e.target.closest('button')) return;
    // While the grid is still casting, a tap on a tile that has already cooled into its poster opens it, instead of doing nothing for a second
    if (castOn) {
      const x = e.clientX - W / 2, y = H / 2 - e.clientY, i = tiles.findIndex(T => x >= T.x0 && x <= T.x0 + T.s && y >= T.y0 && y <= T.y0 + T.s);
      if (i >= 0 && tIntro > castT[i] + .45) { enterSteady(true); activate(i); }
      return;
    }
    if (holding) release([e.clientX - W / 2, H / 2 - e.clientY]);
    else if (tIntro < SPU.FREEZE) pokeGlass(e.clientX, e.clientY);
    else knockThird([e.clientX - W / 2, H / 2 - e.clientY]);
  });
  skipBtn.addEventListener('click', skipIntro);
  for (const k of ['pointermove', 'pointerdown']) addEventListener(k, e => { you.x = e.clientX / W * 2 - 1; you.y = 1 - e.clientY / H * 2; you.on = true; you.mouse = e.pointerType === 'mouse'; }, { passive: true, capture: true });
  addEventListener('pointermove', e => {
    if (mode !== 'steady' || REDUCE) return;
    if (e.pointerType === 'mouse' || e.buttons) { tiltT.x = (e.clientY / H - .5) * .26; tiltT.y = (e.clientX / W - .5) * .34; }
  }, { passive: true });
  addEventListener('pointermove', e => { if (mode === 'intro' && e.isPrimary && (e.pointerType === 'mouse' || e.buttons)) {
    // A finger drags the view from wherever it came down; a mouse points at it
    if (e.pointerType === 'mouse') { gaze.tx = e.clientX / W * 2 - 1; gaze.ty = 1 - e.clientY / H * 2; }
    else { const m = Math.min(W, H) * .42; gaze.tx = Math.max(-1, Math.min(1, (e.clientX - grip.x) / m)); gaze.ty = Math.max(-1, Math.min(1, (grip.y - e.clientY) / m)); }
  } }, { passive: true });
  for (const k of ['pointerup', 'pointercancel']) addEventListener(k, e => { if (e.pointerType !== 'mouse') gaze.tx = gaze.ty = 0; });
  addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') tiltT.x = tiltT.y = 0; });
  addEventListener('pointerdown', e => { if (mode === 'intro' && e.isPrimary && e.button === 0 && e.target !== termCanvas && !e.target.closest('button, a')) { grip.down = performance.now(); grip.x = e.clientX; grip.y = e.clientY; } }, { passive: true, capture: true });
  for (const k of ['pointerup', 'pointercancel', 'blur']) addEventListener(k, unGrip, { capture: true });
  addEventListener('keyup', e => { if (e.key === 'Enter' || e.key === " ") { unGrip(); if (!you.mouse) gaze.tx = gaze.ty = 0; } });
  addEventListener('pointermove', e => { if (mode === 'start' && e.pointerType === 'mouse' && !REDUCE) wade(e.clientX, e.clientY, performance.now()); }, { passive: true });
  addEventListener('contextmenu', e => { if (mode === 'intro' && grip.down) e.preventDefault(); });
  // Turning the phone does the same as the mouse, unless a finger is on the glass
  let touching = false; for (const [k, v] of [['pointerdown', true], ['pointerup', false], ['pointercancel', false]]) addEventListener(k, e => { touching = v; }, { passive: true, capture: true });
  if (!REDUCE) lean((x, y) => { if (touching || you.mouse) return; if (mode === 'start') tipGlass(x, y); else if (mode === 'intro') { gaze.tx = x; gaze.ty = y; } else if (mode === 'steady') { tiltT.x = -y * .10; tiltT.y = x * .14; } });
  document.documentElement.addEventListener('mouseleave', () => { tiltT.x = tiltT.y = gaze.tx = gaze.ty = 0; });
  addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const go = (e.key === 'Enter' || e.key === ' ') && !e.target.closest('button, a');
    // A held key repeats: only the first press knocks
    if (go && e.repeat) { if (mode !== 'steady') e.preventDefault(); return; }
    if (mode==='film') { if(e.key==='Escape') film.close(false); return; }
    if (offer.open) return;   // it has its own keys
    if (mode === 'start') { if (e.key === 'Escape') { skipIntro(); return; } if (go) { e.preventDefault(); crack(term.cur[0], term.cur[1]); } return; }
    if (mode === 'intro') {
      if (e.key === 'Escape') skipIntro();
      else if (go && holding) { e.preventDefault(); release(knockP); }
      else if (go && tIntro >= SPU.FREEZE && !knock3) { e.preventDefault(); knockThird(null); }
      else if (go && !castOn) { e.preventDefault(); pokeGlass(W * (.35 + .3 * Math.random()), H * (.35 + .25 * Math.random())); grip.down = performance.now(); grip.x = W * .3; grip.y = H / 2; }
      // Held with the space bar, the arrows do the walking round
      else if (grip.down && /^Arrow/.test(e.key)) { e.preventDefault(); if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') gaze.tx = e.key === 'ArrowLeft' ? -1 : 1; else gaze.ty = e.key === 'ArrowUp' ? 1 : -1; }
      return;
    }
    if (mode !== 'steady') return;
    const n = '123456789'.indexOf(e.key);
    if (n >= 0 && e.key.length === 1) { e.preventDefault(); links[n].focus(); activate(n); return; }
    const mv = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 3, ArrowUp: -3 }[e.key];
    if (mv !== undefined) { e.preventDefault(); const cur = links.indexOf(document.activeElement); links[cur < 0 ? 0 : (cur + mv + 9) % 9].focus(); }
  });
  $('#again').addEventListener('click', () => { if (mode !== 'steady' || offer.open) return; if (way() === 'film' || way() === 'grid') putOffer(); else replay(); });
  addEventListener('pageshow', e => { if (e.persisted && (mode === 'exit' || mode === 'leave')) backToGrid(); });
  // The tab and the console are behind the screen too (backstage.js)
  tabKnock(TEXT.tab, REDUCE, s => { if (mode === 'steady' && s > 6 && hover < 0) { cap.innerHTML = TEXT.tab.home; cameT = -1e9; stillT = 0; cames = 0; setTimeout(() => { if (mode === 'steady' && hover < 0) setCaption(-1); }, 5000); } });
  // A knock with no place on the screen: from the console, on the back of the phone, on the desk. It lands on a bare stretch of glass. own: it made its own sound
  const spot = () => { const left = Math.min(...tiles.map(T => T.x0 + W / 2)), low = Math.max(...tiles.map(T => H / 2 - T.y0)); return left > 150 ? [left / 2 + Math.random() * 20, H * (.4 + .2 * Math.random())] : [W * (.3 + .4 * Math.random()), Math.min(H - 64, (low + 96 + H) / 2)]; };
  const blind = own => {
    if (offer.open || document.documentElement.classList.contains('writing')) return false;
    if (mode === 'steady') { if (REDUCE || steadyT < .6) return false; const [x, y] = spot(); knockOnGlass(x, y, own); return true; }
    if (mode === 'start' && !probing) { crack(term.cur[0], term.cur[1]); return true; }
    if (mode !== 'intro' || castOn || knock3) return false;
    if (tIntro >= SPU.FREEZE) knockThird(null); else pokeGlass(W * (.3 + .4 * Math.random()), H * (.3 + .4 * Math.random()), own);
    return true; };
  consoleKnock(TEXT.console, n => { const ok = blind(); if (ok) for (let i = 1; i < n; i++) setTimeout(blind, 270 * i); return ok; });
  // The back of the phone. The first pane only breaks for two knocks close together: one jolt may be nothing but the phone being put down
  let felt = 0; const tellFor = (html, ms) => { if (mode !== 'steady' || hover >= 0) return; cap.innerHTML = html; setTimeout(() => { if (mode === 'steady' && hover < 0) setCaption(-1); }, ms); };
  const onBack = () => { const n = performance.now(), twice = n - felt < 650; felt = n; if (mode === 'start' && !twice) return; if (blind(true) && mode === 'steady' && !backTold) { backTold = true; tellFor(TEXT.thump.felt, 6000); } };
  const desk = $('#desk'); let stop = null;
  const phone = matchMedia('(pointer: coarse)').matches;
  if (phone && !backAsks()) { if (feelBack(onBack)) setInterval(() => { if (mode === 'steady' && steadyT > 14 && !backTold && taps.length === 0 && heyT < 0) { backTold = true; tellFor(TEXT.thump.back, 7000); } }, 1500); }
  else if (phone ? backAsks() : HOVER && canHear()) {
    desk.hidden = false; desk.textContent = phone ? TEXT.thump.askBack : TEXT.thump.ask;
    desk.addEventListener('click', async () => {
      if (stop) { stop(); stop = null; desk.setAttribute('aria-pressed', 'false'); desk.textContent = TEXT.thump.ask; setCaption(-1); return; }
      desk.disabled = true;
      try {
        if (phone) { if (await DeviceMotionEvent.requestPermission() !== 'granted') throw 0; feelBack(onBack); desk.hidden = true; tellFor(TEXT.thump.back, 7000); }
        else { stop = await hearDesk(() => { if (mode !== 'intro' || !sndOn || tIntro >= SPU.FREEZE) blind(true); })   /* while the film is playing out loud it would only hear the film */; desk.setAttribute('aria-pressed', 'true'); desk.textContent = TEXT.thump.on; tellFor(TEXT.thump.desk, 8000); }
      } catch (e) { tellFor(TEXT.thump.no, 5000); }
      desk.disabled = false;
    });
    addEventListener('pagehide', () => { stop?.(); stop = null; desk.setAttribute('aria-pressed', 'false'); desk.textContent = phone ? TEXT.thump.askBack : TEXT.thump.ask; });
  }
  openDoor(); const post = createMail(s => { crowd?.type(s); door?.type(s); }, k => { play('crack', k > 1 ? .3 : .42); vibrate(14); }); post.closed = () => { if (innerHeight !== H || innerWidth !== W) dispatchEvent(new Event('resize')); };
  addEventListener('resize', () => {
    if (post.open && innerWidth === W) return;   // only the keyboard coming up
    if (mode === 'intro' && !rsz) holdPicture();
    W = innerWidth; H = innerHeight; D = camDist();
    camera.aspect = W / H; camera.updateProjectionMatrix();
    fitGL(); layout();
    winT = -1;
    if (mode === 'start') { sizeTerm(); drawTerm(); }
    else if (mode === 'steady') { buildSteady(false); resetCam(); }
    else if (mode === 'intro') {
      // Mid-intro everything was laid out for the old size. Keep the last picture up while the resizing settles, lay the
      // intro out again at the new size, at the same moment, draw it once, and only then dissolve into it. Never black
      if (!rsz) rsz = { w: rW, h: rH };
      cancel(rszT); rszT = later(() => {
        const o = rsz; rsz = null;
        try { if (mode === 'intro') { replan(o.w, o.h); renderFrame(); } } finally { letGo(); }
      }, 180);
    }
    offer.place(term.top);
    rW = W; rH = H;
  });
  let gi = 0;
  setInterval(() => { if (mode === 'steady') $('#spin').textContent = G[gi = (gi + 1) % G.length]; }, 120);
}

function replay() {
  uiShown(false); hover = -1;
  mode = 'start';
  // The screen they broke last time has been mended with gold, and the three have something to say about it
  if (recall() && !MAIL) { Q = TEXT.back.ask; R = TEXT.back.answer; RT = R.join(''); RE = TEXT.back.cracked; }
  Object.assign(term, { typed: 0, think: -1, rt: 0, re: 0, hit: 0, hint: false, cursor: true });
  termCanvas.classList.remove('gone');
  const ready = () => {
    Object.assign(term, { typed: Q.length, rt: RT.length, hint: true }); sizeTerm(); drawTerm();
    film.show(true); skipBtn.hidden = false; say(TEXT.ui.live.start); warmStart();
  };
  if (tier) { ready(); return; }
  // They came straight to the grid, so this device has not been timed yet
  sizeTerm(); drawTerm(); probing = true; requestAnimationFrame(() => setTimeout(() => gate(ready)));
}

// Rotation or window resize mid-intro: same seed, knock points scaled to the new size, built again and stepped to the current moment
// (positions are all closed-form in story time, as with ?freeze). Cues and sounds already played are not replayed
let rW = W, rH = H, rsz = null, rszT = 0;
// The last frame at the old size, kept over the canvas while the new layout is worked out (over a second on a slow device)
const held = document.createElement('canvas'); held.id = 'held'; held.setAttribute('aria-hidden', 'true');
let heldT = 0;
function holdPicture() {
  const g = renderer.domElement;
  // Drawn again right here: the browser drops the drawing buffer once a frame has been shown
  renderFrame();
  held.width = g.width; held.height = g.height; held.getContext('2d').drawImage(g, 0, 0);
  cancel(heldT); held.className = 'on';
  if (!held.parentNode) g.after(held);
}
function letGo() {
  held.className = '';
  cancel(heldT); heldT = later(() => { held.remove(); held.width = held.height = 1; }, 500);
}
function replan(w0, h0) {
  const kx = W / w0, ky = H / h0, sc = p => p && [p[0] * kx, p[1] * ky];
  const t = tIntro, k3 = sc(knock3);
  if (termTex) termTex.dispose();
  sizeTerm(); drawTerm();
  termTex = new THREE.CanvasTexture(termCanvas);
  termTex.colorSpace = THREE.SRGBColorSpace; termTex.generateMipmaps = false; termTex.minFilter = THREE.LinearFilter;
  shardMat.uniforms.uTerm.value = termTex;
  knock1 = sc(knock1); knockP = sc(knockP);
  buildIntro(knock1); planSeep(seepT0);
  if (!holding) aimBurst(knockP);
  dustMat.uniforms.uImpact.value.set(knockP[0], knockP[1]);
  disposePane(); castOn = false;
  simT = simAt(t); cueI = 0;
  // The third-knock glass is rebuilt where it was knocked (it snapshots the frame again); once it has flown off (burst + 1.8 s) it is not needed
  knock3 = k3 && t < T_BANG + 1.8 ? null : k3;
  if (k3 && !knock3) knockThird(k3, false);
  // Waiting for the third knock: keep waiting (updateIntro would otherwise auto-knock, as in the ?freeze debug view)
  const hold3 = !knock3 && t >= SPU.WAIT;
  if (hold3) knock3 = [0, 0];
  updateIntro(false);
  if (hold3) knock3 = null;
}

// The refraction map is only read by glass under the water, which is clipped away once the lens is well above the surface:
// no need to render it there (saves a whole extra scene pass through the sky)
// Shaders the intro first draws mid-flight (glow pass, sea, clouds, god rays, black hole, molten gold, the third knock's glass) and the sea's noise textures:
// prepared one piece a frame from the moment the prompt starts typing, so none stalls the frame it first shows in. Each shader is built for the
// target it really draws into (the composer's linear buffer, its own buffer, or the screen), or the cached program would not match.
// A piece the intro needs before its turn simply builds on first use, as before. Grid-only visits never start this
let warmQ = null, warmWait = null, paneWarm = null;
function warmStart() {
  if (warmQ) return;
  const rt = composer.readBuffer, quad = m => new THREE.Mesh(sea.bg.geometry, m);
  const c = (o, t = rt, sc = scene) => () => { renderer.setRenderTarget(t); return renderer.compile(o, camera, sc); };
  paneWarm = paneMat(null, [0, 0]);   // kept: disposing it would drop the cached program the real pane reuses
  const back = m => () => { renderer.setRenderTarget(rt); return renderer.compile(m, inside.camera, inside.scene); };
  warmQ = [() => { inside.mirror(renderer, W, H); }, back(inside.scene), c(flock), c(bank), c(palm), c(ask), c(quad(comp.material)), ...sea.warm(camera, rt), ...sky.warm(camera), c(quad(rays.prep), rays.rtA), c(quad(rays.blur), rays.rtB),
    ...space.warm(renderer, camera, scene, rt), c(sparkPts), c(liqPts, fieldRT, liqScene), c(quad(paneWarm), null)];
}
// One step a frame: build the next piece, or, once its shaders have compiled (in the background where the browser can), fetch their uniforms so the first real draw finds them ready.
// all: everything left, now (frozen debug frames)
function warmTick(all) {
  do {
    if (warmWait) {
      if (!all && !warmWait.every(p => p.isReady())) return;
      warmWait.forEach(p => { p.getUniforms(); p.getAttributes(); }); warmWait = null;
    } else if (warmQ && warmQ.length) {
      const mats = warmQ.shift()(); renderer.setRenderTarget(null);
      if (mats) warmWait = [...mats].map(m => renderer.properties.get(m).currentProgram).filter(Boolean);
    } else return;
  } while (all);
}
// Behind the screen: from the moment the lens starts to fall toward the cursor until the glass breaks
const zoomed = { on: false };
let waitT0 = -1;
const YOUK = .36;   // how strongly the cracked glass mirrors them
function insideFrame() {
  const e = mode === 'intro' && seaOn ? elapsed(tIntro) : 0, on = e > INSIDE.DIVE - .02;
  insidePass.enabled = on;
  // Laid out while the cursor hangs still, so the fall itself never waits for it
  if (e > INSIDE.GATHER) inside.plan({ key: crackInfo, W, H, D, dpr: DPR, shards, crackEdge, first: knock1, second: knockP });
  if (!on) { space.sparkMat.uniforms.uSz.value = 18; scenePass.enabled = true; insidePass.clear = false; if (zoomed.on) { camera.clearViewOffset(); zoomed.on = false; } return false; }
  if (zoomed.on) camera.clearViewOffset();
  camera.updateMatrixWorld();
  v3.copy(rimPoint()).project(camera);
  const c = [v3.x, v3.y];
  // Time stands still for the third knock, but they do not
  if (tIntro < SPU.FREEZE) waitT0 = -1; else if (waitT0 < 0) waitT0 = time;
  const wait = window.holdAge ?? (waitT0 < 0 ? 0 : time - waitT0);
  inside.frame({ t: tIntro, time, wait, from: c, tap: knock3 && tIntro >= SPU.WAIT ? knock3 : null, term: termTex, buffer: renderer.domElement.height });
  // The hole falls away round the pane: the same view, cut down to a window about the cursor, so it stays sharp at any depth
  const { zoom: z, at, cover } = inside.lay;
  scenePass.enabled = !cover; insidePass.clear = cover;
  // The petals stay points of light as they part round the lens, instead of swelling into beads
  space.sparkMat.uniforms.uSz.value = 18 * (1 - .72 * smooth01((z - 1.5) / 7));
  if (!cover) {
    const w = W / z, h = H / z;
    camera.setViewOffset(W, H, (c[0] * .5 + .5) * W - (at[0] * .5 + .5) * w, (.5 - c[1] * .5) * H - (.5 - at[1] * .5) * h, w, h);
    zoomed.on = true;
  } else zoomed.on = false;
  return true;
}
// The nine windows move whenever the grid can be seen, and are painted once as the last knock lands (the glass mirrors them). Still for reduced motion
let winT = -1;
function windowsFrame() {
  if (!(castOn || mode === 'steady' || mode === 'exit' || (pane && winT < 0)) || (REDUCE && winT >= 0)) return;
  winT = time; wins.resize(tiles[0].s * RS); wins.frame(REDUCE ? 3.2 : time + 1.4, mode === 'exit' ? exitTile : hover, stirAt(), mode === 'exit' ? smooth01((exitAct() - exitCast()) / .34) : 0, mode === 'exit' ? performAct() : -1);
}
// The pointer stirs the liquid gold in its tile: position there, and how fast it moves
const stir = { x: 0, y: 0, vx: 0, vy: 0, at: 0, v: new THREE.Vector4() };
function stirAt() {
  const T = tiles[POSTERS.indexOf('gold')], age = performance.now() - stir.at; if (!T || age > 250) return null;
  return stir.v.set((stir.x - T.x0) / T.s, (stir.y - T.y0) / T.s, stir.vx / T.s * Math.exp(-age / 90), stir.vy / T.s * Math.exp(-age / 90));
}
addEventListener('pointermove', e => {
  const n = performance.now(), x = e.clientX - W / 2, y = H / 2 - e.clientY, d = Math.max(8, n - stir.at) / 1000, k = n - stir.at > 120 ? 0 : 1, lim = v => Math.max(-1400, Math.min(1400, v));
  Object.assign(stir, { vx: lim((x - stir.x) / d) * k, vy: lim((y - stir.y) / d) * k, x, y, at: n });
}, { passive: true });
function renderFrame() {
  const within = insideFrame();
  windowsFrame();
  const sOn = mode === 'intro' && seaOn;
  // The other screens stay out there behind the nine
  crowd.visible = mode === 'steady' && !sOn;
  if (crowd.visible) {
    const cu = crowd.material.uniforms, hey = bgMat.uniforms.uHey.value, key = W + 'x' + H; if (key !== crowdKey) { crowdKey = key; crowd.plan(W, H, D, true); }
    cu.uAmt.value = 1; cu.uDim.value = .075 * smooth01((steadyT - .4) / 2.6); cu.uTime.value = REDUCE ? 2 : time; cu.uPx.value = H * RS / (2 * Math.tan(camera.fov * Math.PI / 360)); cu.uHoleAt.value.w = W / H;
    if (hey.z > 0) cu.uWave.value.set(hey.x / W * 2 - 1, 1 - hey.y / H * 2, hey.z);
    // The knock that opened the grid was yours, and it was the answer: it goes out through all of them once
    else if (yesT >= 0 && steadyT < 4.6) { const t = steadyT - .6; if (t > 0) { if (yesT === 0) { yesT = 1; if (snd && sndOn) snd.crowd(0); } cu.uWave.value.set(0, 0, t * .85); } else cu.uWave.value.z = -1; }
    else cu.uWave.value.z = -1;
  }
  sea.on = sOn; voidBg.visible = dustPts.visible = !sOn;
  bank.visible = sOn && tIntro > 6.51 && tIntro < 7.59;
  palm.visible = sOn && tIntro > 7.3 && tIntro < 8.6;
  shardMat.uniforms.uTouch.value.w = shardMat.uniforms.uPart.value.w = 0;
  ask.visible = false; if (sOn) ask.pose(elapsed(tIntro), camera);
  if (palm.visible) palm.pose(tIntro, sea.U.uPass.value, handFrame(W / H), RS <= 1);
  flock.visible = sOn && tIntro >= ST.FISH0 && tIntro < SPU.IGN1 + .2;
  if (flock.visible) { camera.updateMatrixWorld(); flock.sort(stateArr, N, camera, H * RS / (2 * Math.tan(camera.fov * Math.PI / 360))); }
  shardMesh.visible = (sOn && tIntro < lastFold) || castOn || mode !== 'intro';
  sparkPts.visible = mode === 'intro' && sparkOn;
  shardMat.uniforms.uSeaOn.value = sOn ? 1 : 0;
  halos.visible = shardMesh.visible && sOn && sea.U.uPass.value > 3 && sea.U.uPass.value < 15.6;
  wakes.visible = sOn && sea.U.uPass.value > 10.2 && sea.U.uPass.value < 18.4;
  if (halos.visible || wakes.visible) { shardMat.uniforms.uWin.value.set(W, H); shardMat.uniforms.uPx.value = H * RS / (2 * Math.tan(camera.fov * Math.PI / 360)); }
  if (mode === 'intro' && tIntro < 1) {
    const box = (u, L) => { if (L) u.set(L[0] / W, L[1] / W, 1 - L[2] / H, L[3] * .5 / H); else u.set(0, 0, 0, 0); };
    box(shardMat.uniforms.uTxtA.value, term.reL); box(shardMat.uniforms.uTxtB.value, term.hint ? term.hintL : null);
  }
  const castView=castOn && pane && pane.cap;
  shardMat.uniforms.uTerm.value=castView ? pane.tex : termTex;
  shardMat.uniforms.uCasting.value=!!castView;
  { const k = mode === 'intro' ? smooth01((tIntro - .05) / .25) * (1 - smooth01((tIntro - .7) / .9)) : 0; shardMat.uniforms.uYouK.value = YOUK * k; if (k > 0) {
      shardMat.uniforms.uYouT.value = inside.mirror(renderer, W, H);
      // It moves when you do
      const at = shardMat.uniforms.uYouAt.value; at.x += ((you.on ? -you.x * .030 : 0) - at.x) * .07; at.y += ((you.on ? -you.y * .016 : 0) - at.y) * .07; } }
  shardMat.uniforms.uCk.value.set(tIntro, mode === 'intro' ? 1 - smooth01((tIntro - .55) / .4) : 0);
  camera.updateMatrixWorld();
  const wake=sea.U.uWake.value;
  wake.w=0;
  if (sOn && tIntro>11 && tIntro<11.8) {
    for(const p of following) if(shards[p.i].guide) {
      const d=elapsed(tIntro)-p.when;
      if(d<-.2 || d>.78)continue;
      v3.fromArray(p.impact).project(camera);
      wake.set(v3.x,d,v3.y,smooth01((d+.2)/.18)*(1-smooth01((d-.137)/.643)));
    }
  }
  space.frame(camera, renderer, tIntro, sOn);
  if (sOn && !space.opaque) { const sw = simT - (tIntro - fishW(tIntro)); sea.frame(camera, sw+.34*Math.max(0,elapsed(tIntro)-37), sw, H, RS, elapsed(tIntro)); sky.frame(camera, tIntro); if (tIntro < SPU.IGN1 + .2 && camera.position.y < sea.U.uYs.value + 170) sea.refract(camera); } else { sea.U.uCloudOn.value = 0; sky.rain.visible = false; }
  if (space.opaque) sea.on = false;
  camera.updateMatrixWorld();
  // Project ✻'s 3D position to screen space so the background star tracks and scales as the camera orbits
  v3.copy(SW).project(camera);
  const sx = (v3.x * .5 + .5) * W, sy = (.5 - v3.y * .5) * H;
  v3.copy(SW).applyMatrix4(camera.matrixWorldInverse);
  const bu = bgMat.uniforms;
  bu.uStar.value.set(sx, sy); bu.uStarR.value = starR0 * (D - SW.z) / Math.max(60, -v3.z);
  bu.uSky.value.set(-camYaw * D, camPitch * D);
  bu.uCast.value = castOn && mode==='intro' ? 1-smooth01((tIntro-T_BANG-.72)/.77) : 0;
  bu.uTime.value = time; bu.uIgnite.value = ignite;
  door?.tick(frameDt); if (mode === 'steady') { wellWish(); bringKnock(performance.now()); comeAndKnock(performance.now()); }
  if (heyT >= 0) { bu.uHey.value.z = (performance.now() - heyT) / 1000; if (bu.uHey.value.z > heyEnd || mode !== 'steady') { heyT = -1; bu.uHey.value.z = -1; } }
  bu.uPar.value.set(tilt.y * 70, -tilt.x * 70);
  shardMat.uniforms.uIgnite.value = Math.min(ignite, 1.3);
  dustMat.uniforms.uTime.value = time; dustMat.uniforms.uIgnite.value = ignite; dustMat.uniforms.uD.value = D;
  dustMat.uniforms.uTiltPx.value.set(tilt.y * 90, -tilt.x * 90);
  comp.enabled = mode === 'intro' && (liqOn || shockA > .003 || sOn);
  // God rays: fade in after breaking through the clouds, peak as birds form ✻ in front of the sun, gone once we rise off it into space
  // ...and flare once more as the sun breaks over Earth's limb behind ✻
  const rk = sOn ? (smooth01((tIntro - SK.OUT) / .6) * .12 + smooth01((tIntro - SK.FORM0) / 1.1) * .36 * (1 + .45 * breathG(tIntro))) * (1 - smooth01((tIntro - SK.END) / .4))
    + .18 * smooth01((tIntro - SPU.SUNUP) / .115) * (1 - smooth01((tIntro - SPU.SUNUP - .08) / .3)) : 0;
  rays.enabled = rk > .001;
  comp.uniforms.uRaysK.value = rk;
  if (rays.enabled) {
    v3.copy(camera.position).addScaledVector(SUNA, 5e4).project(camera); rays.sun.set(v3.x * .5 + .5, v3.y * .5 + .5);
    // Screen angle of the bird ✻'s first spoke, for the beams between spokes
    starPt(SPK0, tIntro, STAR.CF, STAR.E1, STAR.E2, STAR.EZ, 1, 0, spkO);
    const ry = riseAt(tIntro) * 1.12;
    v3.set(STAR.CF[0], STAR.CF[1] + ry, STAR.CF[2]).project(camera);
    v3b.set(STAR.CF[0] + spkO[3] * 500, STAR.CF[1] + ry + spkO[4] * 500, STAR.CF[2] + spkO[5] * 500).project(camera);
    comp.uniforms.uBeamA.value = Math.atan2(v3b.y - v3.y, (v3b.x - v3.x) * W / H);
  }
  { const u = comp.uniforms.uIce.value, k = sOn ? smooth01((tIntro - SK.FORM0 - .5) / .5) * (1 - smooth01((tIntro - SK.END + .14) / .28)) : 0; u.x = rays.enabled ? k : 0;
    if (k > 0) { u.y = Math.tan(22 * Math.PI / 180) / (2 * Math.tan(camera.fov * Math.PI / 360)); u.z = smooth01((tIntro - SK.FORM0 - .55) / .75); v3.copy(SUNA).setY(0).normalize().multiplyScalar(5e4).add(camera.position).project(camera); u.w = v3.y * .5 + .5; } }
  comp.uniforms.uBeamK.value = sOn ? smooth01((tIntro - SK.FORM0) / 1.1) : 0;
  if (comp.enabled) {
    const cu = comp.uniforms;
    const ending = mode==='intro' && tIntro>22.24 && tIntro<T_BANG;
    cu.uKnuckle.value = within ? elapsed(tIntro)-INSIDE.KNOCK : -1;
    if (ending) {
      v3.copy(rimPoint()).project(camera);
      cu.uReturn.value.set(.5+.5*v3.x,.5+.5*v3.y,Math.min(1,(elapsed(tIntro)-elapsed(22.24))/(INSIDE.GATHER-elapsed(22.24))),knock3||freezeAt>=0||tIntro<SPU.WAIT||cursorOn()?1:0);
      // Once the lens is falling, the cursor is the pane itself. The knock travels out from the scar of the first one
      if (within) { const s=inside.scar(); cu.uReturn.value.set(.5+s[0]/W,.5+s[1]/H,0,0); }
    } else cu.uReturn.value.z=0;
    cu.uCapture.value = sOn ? smooth01((tIntro-.52)/.84)*(1-smooth01((tIntro-SPU.FREEZE+.45)/.45)) : 0;
    cu.uShutter.value = Math.floor(elapsed(tIntro)*48);
    cu.uFilm.value = sOn ? 1 - smooth01((Math.abs(camera.position.y - YS) - 45) / 50) : 0;
    cu.uOptics.value = !sOn ? 0 : tIntro < 5.5 ? 1 :
      (tIntro < GUST[1] || (tIntro > SKIM[0] && tIntro < SKIM[1])) ? -1 : 0;
    cu.uSoft.value = sOn ? 1 - smooth01((tIntro - SPU.IGN0) / .4) : 0;
    cu.uAmt.value = liqOn ? 1 : 0;
    cu.uStarUv.value.set(sx / W, 1 - sy / H);
    if (shockAtStar) cu.uShockC.value.set(sx / W, 1 - sy / H); else cu.uShockC.value.set(knockP[0] / W + .5, knockP[1] / H + .5);
    cu.uPit.value.set(mode === 'intro' && seaOn ? holeAt(tIntro) : 0, 1 - smooth01((tIntro - SPU.STOP + .44) / .36));
    { const s = mode === 'intro' && seaOn ? elapsed(tIntro) : 0; cu.uDraw.value = s > 86 && s < 90 ? .34 * smooth01((s - 86.85) / .75) * (1 - smooth01((s - 87.75) / .95)) : 0; }
    if (mode === 'intro' && tIntro < T_HOLD + .1) cu.uSeepT.value.set(Math.max(0, time - seepT0), 1 - smooth01((tIntro - T_HOLD) / .07)); else cu.uSeepT.value.x = -1;
    cu.uShock.value.set(shockR, .05, shockA); cu.uPokeOn.value = pokeTick() && mode === 'intro' && tIntro < SPU.FREEZE ? 1 : 0;
    if (liqOn) { renderer.setRenderTarget(fieldRT); renderer.render(liqScene, camera); renderer.setRenderTarget(null); }
  }
  composer.render();
  // Third knock: snapshot the frame onto the glass shards on impact, then composite shards on top (the burst happens behind them)
  if (pane) {
    renderer.setRenderTarget(null);
    if (!pane.cap) { renderer.copyFramebufferToTexture(pane.tex); pane.cap = true; }
    renderer.autoClear = false; renderer.clearDepth(); renderer.render(pane.sc, paneCam); renderer.autoClear = true;
  }
}
// Speed watch while the intro plays: the probe only timed the black hole, so a device can still fall behind elsewhere. Clarity never drops. When four fifths of
// the last WINDOW ms went by in frames slower than SLOW, and still do at the next quiet moment, time runs down to a stop and the offer comes up; the film
// carries on from there. A hitch, or a second or two of stutter, is let go. BUSY: played seconds where the picture is racing or bursting, never stopped in
// unless they drag on. Past the last of them only the third knock is left, and it is theirs. Whoever chose the live version knowingly is not asked again
const BUSY = [[0, 10], [19.5, 25.5], [33, 37], [50, 53], [58, 63], [86, 92], [103, 1e9]], WINDOW = 5000;
const pace = [];
let slowAt = -1;
function watchSpeed(ms, now) {
  if (freezeAt >= 0 || mode !== 'intro' || introSpeed <= 0 || holding || pane || document.hidden || way() === 'live' || (tier?.forced && !tier.slow)) { pace.length = 0; slowAt = -1; return; }
  if (halting) { introSpeed = Math.max(0, introSpeed - ms / 700); if (!introSpeed) { renderFrame(); putOffer(); } return; }
  pace.push(Math.min(ms, 500));   // one long hang is still one hitch
  let all = 0, slow = 0; for (const f of pace) { all += f; if (f > SLOW || tier?.slow) slow += f; }
  if (all < WINDOW) return;
  while (all - pace[0] >= WINDOW) { const f = pace.shift(); all -= f; if (f > SLOW || tier?.slow) slow -= f; }
  if (slow < all * .8) { slowAt = -1; return; }
  if (slowAt < 0) slowAt = now;
  const e = elapsed(tIntro), b = BUSY.find(([a, z]) => e >= a && e <= z);
  if (b && (b[1] > 1e3 || now - slowAt < 8000)) return;
  halting = true; pace.length = 0; slowAt = -1;
}
let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  if(mode==='film' || (offer.open && mode==='intro')) { last=now; return; }
  watchSpeed(now - last, now);
  const dt = Math.min((now - last) / 1000, .05); last = now; frameDt = dt;
  if (mode === 'start' || mode === 'intro') warmTick(false);
  if (mode === 'start') {
    if (!document.hidden && now-term.now>32) drawTerm();
    return;
  }
  time += dt;
  if (mode === 'intro') {
    if (holding && term.hit<1) {
      const k=Math.max(0,(now-term.impact)/410);
      term.hit=Math.min(1,k); drawTerm(); termTex.needsUpdate=true;
    }
    if (introSpeed > 0) {
      const end = holding ? T_HOLD : wait3 ? SPU.WAIT : Infinity;
      const next = Math.min(end, storyAt(elapsed(tIntro) + dt * introSpeed * gripTick(now, dt)));
      simT += (next-tIntro)*slowmo(next); tIntro=next; updateIntro(true); nudgeAt(elapsed(tIntro));
    }
  } else if (mode === 'steady') updateSteady(dt);
  else if (mode === 'exit') updateExit();
  renderFrame();
  if (grip.print) { grip.print = false; if (mode === 'intro') (keep ||= createKeep(renderer.domElement, TEXT.keep, TEXT.ui.brand)).take(); }
}

// Debug: with ?freeze, call __seek(sec) in console to jump to any timestamp (only steps forward past the burst)
if (renderer && freezeAt >= 0) {
  window.__seek = t => { tIntro = t; simT = simAt(t); updateIntro(false); renderFrame(); return renderer.domElement.toDataURL('image/jpeg', .82); };
  window.__dbg = () => ({ N, stateArr, shards, camera, composer, sea, sky, space, renderer, drops, sparkPts, pane });
  // Resume live playback from a timestamp (for testing the third knock: typing, waiting, auto-crack)
  window.__go = t => { tIntro = t; simT = simAt(t); wait3 = true; knock3 = null; sayAt = -1; introSpeed = 1; };
}
// The prompt starts typing: from here the first knock can come
function openTerminal() { if (seenBefore()) recall(); film.show(true); sndBtn.classList.add('lead'); sndLabel(); skipBtn.hidden = false; startTyping(qs.has('fast')); say(TEXT.ui.live.start); warmStart(); }
// The terminal is up: on to ready() if the device can keep up, to the offer if it can't. Slow has to be measured twice, half a second apart
function gate(ready) {
  const go = weak => { probing = false; if (mode !== 'start') return; if (weak && !probeSkip) { probeTap = null; putOffer(); } else { if (!probeSkip) ready(); heldInput(); } };
  if (!probeTier().skip) go(false);
  else if (tier.forced) go(true);
  else setTimeout(() => go(mode === 'start' && reprobeTier().skip), 500);
}
// The prompt shows on the very first paint: textures, shader builds and the speed probe come after it (frozen debug runs keep the old one-go order).
// Returning visitors and reduced motion go straight to the grid and prepare nothing for the intro
if (renderer) {
  watchContext(renderer.domElement); uiShown(false);
  const debug = qs.has('fast') || qs.has('tier') || freezeAt >= 0;
  const grid = REDUCE || cameBack() || qs.has('steady') || (!debug && ((!MAIL && seenBefore()) || way() === 'film' || way() === 'grid'));
  const toGrid = () => imgReady.then(() => enterSteady(false));
  const boot = () => {
    layout();
    renderFrame();
    if (grid) { probing = false; toGrid(); }
    else gate(openTerminal);
    requestAnimationFrame(loop);
  };
  if (grid || freezeAt >= 0) boot();
  // A knock or Escape in this first moment is held, then acted on once the intro is ready
  else { sizeTerm(); drawTerm(); probing = true; requestAnimationFrame(() => setTimeout(boot)); }
}
// Reached the end without throwing: the scene owns the page (index.html keeps the plain links up otherwise)
window.__btsUp = true;
