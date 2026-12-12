// Everything this page says and shows lives here, in English and Chinese: the terminal script, the nine tiles, their links and posters.
// The engine (main.js and the scene files) never changes per site. To make the page yours, edit this file and nothing else. Drop a language by deleting it from LANGS, TEXTS and TILES.
//
// Each poster is drawn once into a 512 x 512 square of a canvas atlas, using system fonts only.
// Keep the top-left 80 x 80 corner quiet: the engine draws the tile number there.

const MONO = '"SF Mono", ui-monospace, Menlo, Consolas, "Roboto Mono", monospace';
const SANS = '"Helvetica Neue", Helvetica, Arial, Roboto, sans-serif';
const THIN = '"Avenir Next", Avenir, "Segoe UI", Roboto, "Helvetica Neue", sans-serif';
const SCRIPT = '"Snell Roundhand", "Segoe Script", "Brush Script MT", cursive';
const HAND = '"Bradley Hand", "Segoe Print", "Ink Free", "Comic Sans MS", casual, cursive';
const SERIF = '"Hoefler Text", Baskerville, "Baskerville Old Face", Georgia, "Noto Serif", serif';
const TYPE = '"American Typewriter", "Courier New", Courier, monospace';
const TAU = Math.PI * 2;

function mulberry32(a) {
  return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }

// Language: ?lang=zh|en wins, then the visitor's own pick from the language button, then the browser's language list.
const LANGS = ['en', 'zh'];
function pickLang() {
  const q = new URLSearchParams(location.search).get('lang');
  if (LANGS.includes(q)) return q;
  try { const s = localStorage.getItem('bts-lang'); if (LANGS.includes(s)) return s; } catch (e) { /* storage blocked */ }
  for (const l of navigator.languages || [navigator.language || '']) {
    const k = l.toLowerCase().split('-')[0];
    if (LANGS.includes(k)) return k;
  }
  return 'en';
}
export const LANG = pickLang();

const TEXTS = {
  en: {
    name: '✻ Claude', model: 'Opus 5.5 · guide mode', dir: '~/Tsibec',
    ask: "Heard there's something behind the screen?",
    answer: ['Yep. Nine sites, all right back here.', 'Give it a knock.'],
    think: 'Pondering…',
    cracked: 'It cracked. Knock again.',
    say: "It's right behind this. One more knock.",
    hint: ['Click anywhere, or press Enter', 'Tap anywhere'],          // [mouse, touch]
    sound: { lead: 'Headphones on, sound up, then knock', leadOn: 'Sound is on. Knock on the screen.', on: 'Sound: on', off: 'Sound: off' },
    pick: ['Pick one and click to break it open.<small>1–9 opens a tile, arrow keys move, Enter goes</small>',
      'Pick one and tap to break it open.<small>Coded alongside Claude, Gemini and ChatGPT</small>'],
    // Page chrome outside the canvas. other: the language button, which switches to the other language.
    ui: { html: 'en', title: 'Behind the Screen', brand: 'Behind the Screen', skip: 'Skip', again: 'Knock again', grid: 'Nine links',
      other: ['zh', '中文'], sndW: '116px',
      // Read out by screen readers as the intro moves on (the canvas itself is hidden from them)
      live: { start: 'Press Enter to knock, or Escape to skip to the nine links.', intro: 'The screen cracked. Press Enter to knock again, or Escape to skip.',
        third: 'Time has stopped. Press Enter for one more knock.', grid: 'Nine links. Numbers 1 to 9 open one, arrow keys move between them.' },
      sr: "Claude, in guide mode. You ask: Heard there's something behind the screen? Claude: Yep. Nine sites, all right back here. Give it a knock." },
  },
  zh: {
    name: '✻ 小克 Claude', model: 'Opus 5.5 · 带路模式', dir: '~/Tsibec',
    ask: '听说屏幕后面还有东西？',
    answer: ['有。这个页面的主人做的九样东西，全在这后面。', '敲一下试试。'],
    think: '琢磨中…',
    cracked: '裂了。再敲一下。',
    say: '就在这后面。再敲一下。',
    hint: ['点哪儿都行，或者按回车', '点哪儿都行'],
    sound: { lead: '戴上耳机、开声音再敲', leadOn: '声音已开，敲屏幕吧', on: '声音：开', off: '声音：关' },
    pick: ['挑一个，点它就敲开<small>按 1–9 直接开，方向键挪，回车打开</small>',
      '挑一个，点它就敲开<small>代码是小克、哈基米和鸡屁踢陪着一起写的</small>'],
    ui: { html: 'zh-CN', title: '屏幕后面', brand: '屏幕后面', skip: '跳过', again: '再敲一次', grid: '九个入口',
      other: ['en', 'EN'], sndW: '98px',
      live: { start: '按回车敲屏幕，按 Esc 直接看九个入口。', intro: '屏幕裂了。按回车再敲一下，按 Esc 跳过。',
        third: '时间停住了。按回车再敲最后一下。', grid: '九个入口。按 1 到 9 直接打开，方向键在入口之间移动。' },
      sr: '小克 Claude，带路模式。你问：听说屏幕后面还有东西？小克：有。这个页面的主人做的九样东西，全在这后面。敲一下试试。' },
  },
};
export const TEXT = TEXTS[LANG];

// The nine tiles, in grid order, per language: [name, one line shown under the grid, where the tile goes].
// A tile can send each language somewhere different, e.g. a live demo in that language.
const GH = 'https://github.com/czynk5tcn2-afk/Tsibec-';
const TILES = {
  en: [
    ['Fluid Lab', 'Charge qi in a WebGL golden fluid, parry palms, live synth audio', 'https://fluid.tsibec.com/'],
    ['How the opening was made', 'The prompt, the rules and three before/after rounds behind this opening', 'https://tsibec.com/making-of/'],
    ['AI Group Chat', 'Claude, ChatGPT & Gemini in one group chat, live demo (UI in Chinese)', 'https://chat.tsibec.com/'],
    ['AI Chat Export', 'Mac apps that save Claude & ChatGPT chats as clean Markdown, ready to download', GH + 'chat-export'],
    ['Desktop Companion', 'Swift macOS desk pet that watches AI quota limits, ready to download', GH + 'desk-pet'],
    ['Quota Tools', 'Start Claude & Codex usage windows on your own schedule, plus a usage log', GH + 'quota-tools'],
    ['My AI Setup', 'The rules, hooks and skills I give Claude Code, ready to copy', GH + 'ai-setup'],
    ['Dopamine Schedule', 'Timetable & spaced-repetition study app with WebGL showcase, live demo', 'https://schedule.tsibec.com/en/'],
    ['Make your own', 'Fork it on GitHub and put your nine links here', GH + 'behind-the-screen'],
  ],
  zh: [
    ['流体实验室', 'WebGL 金色流体蓄气、接掌练功，声音现场合成，点开就能玩', 'https://fluid.tsibec.com/'],
    ['开场怎么做的', '这段开场背后的提示词、规矩和三轮前后对比（英文页）', 'https://tsibec.com/making-of/'],
    ['多 AI 群聊', '把 Claude、ChatGPT、Gemini 拉进一个群一起讨论，点开就是在线演示', 'https://chat.tsibec.com/'],
    ['AI 对话导出', 'Mac 小应用，把 Claude 和 ChatGPT 的对话干净导出成 Markdown，下载就能用', GH + 'chat-export'],
    ['薰子桌宠', 'Swift 写的无边框 Mac 桌宠，顺便盯着 AI 额度，下载就能用', GH + 'desk-pet'],
    ['额度工具', '管好你的 AI 额度：按你定的时间预热 Claude 和 Codex，外加额度记录', GH + 'quota-tools'],
    ['我的 AI 设置', '我给 Claude Code 定的规矩、钩子和技能，拿去改成你的', GH + 'ai-setup'],
    ['多巴胺课程表', '课程表＋间隔复习刷题，点开就是在线演示', 'https://schedule.tsibec.com/'],
    ['做一个你自己的', '去 GitHub 拷一份，换上你自己的九个链接', GH + 'behind-the-screen'],
  ],
};
const FLOOD = ['#140b24', '#0a0a0c', '#231f20', '#1e1b18', '#fff3f6', '#0f1a15', '#15171c', '#0d1b3e', '#1f1e1c'];
// [name, line, flood color, url]
export const SITES = TILES[LANG].map(([name, line, url], i) => [name, line, FLOOD[i], url]);

// Images the posters may draw, loaded before the atlas is painted: { key: 'img/file.webp' }
export const IMAGES = {};

// ———— poster helpers ————
function neon(c, draw, glow, core) {
  c.save(); c.shadowColor = glow;
  c.shadowBlur = 36; draw(glow); c.shadowBlur = 14; draw(glow);
  c.shadowBlur = 0; draw(core);
  c.restore();
}
// A crescent: circle (cx, cy, R) minus circle (cx + ox, cy + oy, r)
function crescent(c, cx, cy, R, ox, oy, r) {
  const d = Math.hypot(ox, oy), base = Math.atan2(oy, ox);
  const a = Math.acos((R * R + d * d - r * r) / (2 * R * d));
  const b = Math.acos((r * r + d * d - R * R) / (2 * r * d));
  c.beginPath();
  c.arc(cx, cy, R, base + a, base - a + TAU, false);
  c.arc(cx + ox, cy + oy, r, base + Math.PI + b, base + Math.PI - b, true);
  c.closePath();
}
// 5 x 7 bitmap letters for the pixel poster
const GLYPH = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  G: ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.###.'],
  I: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '#####'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  N: ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
};
function pixelText(c, str, x0, y0, u, col) {
  c.fillStyle = col;
  [...str].forEach((ch, k) => (GLYPH[ch] || []).forEach((row, ry) => [...row].forEach((v, rx) => {
    if (v === '#') c.fillRect(x0 + (k * 6 + rx) * u, y0 + ry * u, u, u);
  })));
}
const pixelW = (str, u) => (str.length * 6 - 1) * u;
function ruledText(c, t, x, y, w, col) { c.fillText(t, x, y); c.fillStyle = col; c.fillRect(x, y + 10, w, 2); }

export const POSTERS = [
  // 1 Fluid Lab: iridescent fluid swirl + neon rain
  (c, x, y, S) => {
    c.save(); c.translate(x, y);
    const bg = c.createLinearGradient(0, 0, S, S);
    bg.addColorStop(0, '#0a0616'); bg.addColorStop(.55, '#190e38'); bg.addColorStop(1, '#081b2e');
    c.fillStyle = bg; c.fillRect(0, 0, S, S);
    for (const [cx, cy, r, col] of [
      [310, 175, 160, 'rgba(255,58,165,.34)'],
      [185, 250, 150, 'rgba(47,212,255,.32)'],
      [270, 290, 130, 'rgba(167,107,255,.28)'],
    ]) {
      const g = c.createRadialGradient(cx, cy, 10, cx, cy, r);
      g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.fillRect(0, 0, S, S);
    }
    const rnd = mulberry32(19);
    c.strokeStyle = 'rgba(140,220,255,.25)'; c.lineWidth = 1.5;
    for (let i = 0; i < 42; i++) {
      const rx = 40 + rnd() * 430, ry = 100 + rnd() * 240;
      c.beginPath(); c.moveTo(rx, ry); c.lineTo(rx - 6, ry + 26 + rnd() * 22); c.stroke();
    }
    c.textAlign = 'center';
    c.font = `italic 700 66px ${SCRIPT}`;
    neon(c, col => { c.fillStyle = col; c.fillText('Fluid Lab', 268, 224); }, '#ff3d9a', '#ffe3f2');
    c.font = `600 34px ${THIN}`; c.letterSpacing = '10px';
    neon(c, col => { c.fillStyle = col; c.fillText('PALM CLASH', 268, 294); }, '#2fd4ff', '#dcf8ff');
    c.letterSpacing = '0px';
    c.fillStyle = '#a8c7e6'; c.font = `500 20px ${MONO}`;
    c.fillText('WebGL · Procedural Synth', 256, 444);
    c.restore();
  },
  // 2 Making of: three film frames (sea, sky, space) from the review rounds
  (c, x, y, S) => {
    c.save(); c.translate(x, y);
    c.fillStyle = '#0a0a0c'; c.fillRect(0, 0, S, S);
    c.fillStyle = '#17171a'; c.fillRect(0, 96, S, 196);
    c.fillStyle = '#0a0a0c';
    for (let k = 0; k < 15; k++) { rr(c, 14 + k * 34, 106, 18, 12, 3); c.fill(); rr(c, 14 + k * 34, 270, 18, 12, 3); c.fill(); }
    const frames = [
      [['#9fd8e6', '#2f8a95', '#0d3b45']],
      [['#f6c48a', '#e08a5a', '#5a3d6e']],
      [['#000000', '#000000', '#000000']],
    ];
    frames.forEach(([cols], i) => {
      const fx = 34 + i * 152, fy = 128, fw = 140, fh = 132;
      const g = c.createLinearGradient(0, fy, 0, fy + fh);
      g.addColorStop(0, cols[0]); g.addColorStop(.55, cols[1]); g.addColorStop(1, cols[2]);
      c.save(); rr(c, fx, fy, fw, fh, 6); c.clip(); c.fillStyle = g; c.fillRect(fx, fy, fw, fh);
      if (i === 0) {
        c.fillStyle = 'rgba(255,255,255,.75)';
        for (let f = 0; f < 6; f++) { c.beginPath(); c.ellipse(fx + 26 + f * 18, fy + 92 - (f % 2) * 14, 9, 3.5, -.4, 0, TAU); c.fill(); }
      } else if (i === 1) {
        const sun = c.createRadialGradient(fx + 70, fy + 70, 2, fx + 70, fy + 70, 46);
        sun.addColorStop(0, '#fff6e0'); sun.addColorStop(1, 'rgba(255,220,170,0)');
        c.fillStyle = sun; c.fillRect(fx, fy, fw, fh);
        c.strokeStyle = '#fff2d8'; c.lineWidth = 2;
        for (let k = 0; k < 8; k++) { const t = k * TAU / 8; c.beginPath(); c.moveTo(fx + 70, fy + 70); c.lineTo(fx + 70 + Math.cos(t) * 12, fy + 70 + Math.sin(t) * 12); c.stroke(); }
      } else {
        const disk = c.createLinearGradient(fx, 0, fx + fw, 0);
        disk.addColorStop(0, '#5a3a14'); disk.addColorStop(.5, '#f2c46d'); disk.addColorStop(1, '#5a3a14');
        c.strokeStyle = disk; c.lineWidth = 10; c.beginPath(); c.ellipse(fx + 70, fy + 70, 62, 16, 0, 0, TAU); c.stroke();
        c.beginPath(); c.arc(fx + 70, fy + 66, 32, 0, TAU); c.fillStyle = '#000'; c.fill();
        c.strokeStyle = '#ffe9b8'; c.lineWidth = 3; c.stroke();
      }
      c.restore();
    });
    c.fillStyle = '#f2eee6'; c.font = `700 54px ${SANS}`; c.fillText('Making of', 40, 384);
    c.fillStyle = '#e2b96f'; c.font = `500 21px ${MONO}`; c.fillText('~90 AI review rounds', 40, 428);
    c.fillStyle = '#8f8a82'; c.fillText('prompt · rules · before/after', 40, 462);
    c.restore();
  },
  // 3 AI Group Chat: colored avatars talking in one thread
  (c, x, y, S) => {
    c.save(); c.translate(x, y);
    c.fillStyle = '#231f20'; c.fillRect(0, 0, S, S);
    const msgs = [
      ['C', '#c78060', 'Diverge first.', 0],
      ['G', '#4d8873', 'Then check the facts.', 0],
      ['', '#6ea0ff', 'Then we decide.', 1],
    ];
    msgs.forEach(([who, col, text, me], i) => {
      const by = 104 + i * 74, bw = 300;
      const bx = me ? S - 56 - bw : 112;
      if (!me) {
        c.beginPath(); c.arc(76, by + 26, 22, 0, TAU); c.fillStyle = col; c.fill();
        c.fillStyle = '#ffffff'; c.font = `700 22px ${SANS}`; c.textAlign = 'center'; c.fillText(who, 76, by + 34); c.textAlign = 'left';
      }
      rr(c, bx, by, bw, 52, 16); c.fillStyle = me ? 'rgba(110,160,255,.28)' : '#2f2a2b'; c.fill();
      c.fillStyle = '#f5f0e8'; c.font = `500 21px ${SANS}`; c.fillText(text, bx + 20, by + 33);
    });
    c.fillStyle = '#fafaf9'; c.font = `700 54px ${SANS}`; c.fillText('AI Group Chat', 50, 404);
    c.fillStyle = '#d6d3d1'; c.font = `500 21px ${MONO}`; c.fillText('@Claude @ChatGPT @Gemini', 50, 448);
    c.restore();
  },
  // 4 AI Chat Export: two app tiles turning chats into Markdown
  (c, x, y, S) => {
    c.save(); c.translate(x, y);
    c.fillStyle = '#1e1b18'; c.fillRect(0, 0, S, S);
    const cards = [
      ['Claude Export', 'Claude Code / desktop', '#d9825b', '#2a2621', 96],
      ['ChatGPT Export', 'ChatGPT desktop app', '#5fb08f', '#212824', 214],
    ];
    cards.forEach(([t, sub, col, bg, cy]) => {
      rr(c, 58, cy, 396, 96, 14); c.fillStyle = bg; c.fill();
      c.strokeStyle = col; c.lineWidth = 2; c.stroke();
      c.fillStyle = col; c.font = `700 23px ${MONO}`; c.fillText(t, 84, cy + 40);
      c.fillStyle = '#e8e2d8'; c.font = `400 19px ${MONO}`; c.fillText(sub + '  ->  .md', 84, cy + 74);
    });
    c.fillStyle = '#f5f0e8'; c.font = `700 52px ${SANS}`; c.fillText('AI Chat Export', 58, 404);
    c.fillStyle = '#a89f94'; c.font = `500 21px ${MONO}`; c.fillText('macOS · Swift + Python', 58, 448);
    c.restore();
  },
  // 5 Desktop Companion: soft pastel card with speech bubble & quota meter
  (c, x, y, S) => {
    c.save(); c.translate(x, y);
    c.fillStyle = '#fff3f6'; c.fillRect(0, 0, S, S);
    rr(c, 130, 82, 296, 84, 22); c.fillStyle = '#ffffff'; c.fill();
    c.strokeStyle = '#f4b6c8'; c.lineWidth = 3; c.stroke();
    c.fillStyle = '#5c2d3d'; c.font = `600 24px ${SANS}`;
    c.fillText('5h Quota: 24% · Keep going!', 154, 132);
    c.beginPath(); c.arc(256, 266, 70, 0, TAU); c.fillStyle = '#ffd9e4'; c.fill();
    c.fillStyle = '#d94873'; c.font = `700 54px ${THIN}`; c.textAlign = 'center';
    c.fillText('✿', 256, 285);
    c.fillStyle = '#3d1c27'; c.font = `700 44px ${SERIF}`; c.fillText('Desktop Pet', 256, 412);
    c.fillStyle = '#8b5163'; c.font = `500 20px ${MONO}`; c.fillText('Swift · CoreAnimation · macOS', 256, 456);
    c.restore();
  },
  // 6 Quota Tools: two usage meters and the warmup schedule
  (c, x, y, S) => {
    c.save(); c.translate(x, y);
    c.fillStyle = '#0f1a15'; c.fillRect(0, 0, S, S);
    const bars = [['Claude 5h', .24, '#d9825b'], ['Codex 5h', .61, '#5fb08f']];
    bars.forEach(([t, v, col], i) => {
      const by = 104 + i * 84;
      c.fillStyle = '#dfeee6'; c.font = `600 21px ${MONO}`; c.fillText(t, 52, by);
      c.textAlign = 'right'; c.fillText(Math.round(v * 100) + '%', 460, by); c.textAlign = 'left';
      rr(c, 52, by + 14, 408, 20, 10); c.fillStyle = 'rgba(255,255,255,.08)'; c.fill();
      rr(c, 52, by + 14, 408 * v, 20, 10); c.fillStyle = col; c.fill();
    });
    c.fillStyle = '#7fb89e'; c.font = `500 19px ${MONO}`;
    ['06:00', '11:10', '16:20', '21:30'].forEach((t, k) => {
      rr(c, 52 + k * 104, 278, 92, 36, 18); c.strokeStyle = 'rgba(127,184,158,.6)'; c.lineWidth = 2; c.stroke();
      c.textAlign = 'center'; c.fillText(t, 98 + k * 104, 302); c.textAlign = 'left';
    });
    c.fillStyle = '#f2f7f4'; c.font = `700 56px ${SANS}`; c.fillText('Quota Tools', 50, 404);
    c.fillStyle = '#9cc4b2'; c.font = `500 21px ${MONO}`; c.fillText('launchd warmup · usage log', 50, 448);
    c.restore();
  },
  // 7 My AI Setup: the files that shape how the agent works
  (c, x, y, S) => {
    c.save(); c.translate(x, y);
    c.fillStyle = '#15171c'; c.fillRect(0, 0, S, S);
    rr(c, 40, 92, S - 80, 210, 12); c.fillStyle = '#1d2027'; c.fill();
    c.strokeStyle = '#3a4150'; c.lineWidth = 2; c.stroke();
    c.font = `21px ${MONO}`; c.textBaseline = 'middle';
    const rows = [['~/.claude/', '#9DB8D9'], ['  CLAUDE.md', '#F2F0E8'], ['  hooks/', '#e2b96f'], ['  skills/', '#e2b96f'], ['  settings.json', '#A39F94']];
    rows.forEach(([t, col], i) => { c.fillStyle = col; c.fillText(t, 64, 128 + i * 36); });
    c.textBaseline = 'alphabetic';
    c.fillStyle = '#f3f4f7'; c.font = `700 56px ${SANS}`; c.fillText('My AI Setup', 44, 404);
    c.fillStyle = '#a3a9b6'; c.font = `500 21px ${MONO}`; c.fillText('rules · hooks · skills', 44, 448);
    c.restore();
  },
  // 8 Dopamine Schedule: glowing timetable cards + dark showcase pill
  (c, x, y, S) => {
    c.save(); c.translate(x, y);
    const bg = c.createLinearGradient(0, 0, 0, S);
    bg.addColorStop(0, '#0c1836'); bg.addColorStop(1, '#182b5c');
    c.fillStyle = bg; c.fillRect(0, 0, S, S);
    const cols = ['#4F7DFF', '#12B76A', '#F59E0B', '#EC4899'];
    const labels = ['08:00 Calc', '10:00 Eng', '14:00 Lab', '16:00 Review'];
    for (let i = 0; i < 4; i++) {
      const bx = 54 + (i % 2) * 208, by = 112 + ((i / 2) | 0) * 84;
      rr(c, bx, by, 192, 68, 14); c.fillStyle = 'rgba(255,255,255,.09)'; c.fill();
      rr(c, bx, by, 10, 68, 5); c.fillStyle = cols[i]; c.fill();
      c.fillStyle = '#f3f6ff'; c.font = `600 20px ${SANS}`; c.fillText(labels[i], bx + 22, by + 41);
    }
    rr(c, 54, 296, 404, 54, 27); c.fillStyle = 'rgba(79,125,255,.22)'; c.fill();
    c.strokeStyle = '#6ea0ff'; c.lineWidth = 2; c.stroke();
    c.fillStyle = '#dbe8ff'; c.font = `600 20px ${MONO}`; c.textAlign = 'center';
    c.fillText('FSRS Study · WebGL Warp', 256, 330);
    c.textAlign = 'left'; c.fillStyle = '#ffffff'; c.font = `700 50px ${SANS}`;
    c.fillText('Dopamine', 54, 424); c.fillText('Schedule', 54, 476);
    c.restore();
  },
  // 9 Make your own: the page's own terminal, pointing at the source
  (c, x, y, S) => {
    c.save(); c.translate(x, y);
    c.fillStyle = '#1f1e1c'; c.fillRect(0, 0, S, S);
    rr(c, 26, 92, S - 52, 176, 12); c.strokeStyle = '#D77757'; c.lineWidth = 2; c.stroke();
    c.font = `22px ${MONO}`; c.textBaseline = 'middle';
    c.fillStyle = '#9DB8D9'; c.fillText('>', 50, 132); c.fillText('fork behind-the-screen', 82, 132);
    c.fillStyle = '#F2F0E8'; c.fillText('●', 50, 180); c.fillText('Edit content.js:', 82, 180);
    c.fillStyle = '#A39F94'; c.fillText('nine names, colors, links', 82, 212);
    c.fillStyle = '#D77757'; c.fillText('✻', 50, 244); c.fillStyle = '#F2F0E8'; c.fillText('Knock to test.', 82, 244);
    c.textBaseline = 'alphabetic';
    c.fillStyle = '#F2F0E8'; c.font = `700 66px ${SANS}`; c.letterSpacing = '-1px'; c.fillText('Make your', 40, 370); c.fillText('own', 40, 438);
    c.letterSpacing = '0px'; c.fillStyle = '#A39F94'; c.font = `22px ${MONO}`; c.fillText('MIT licensed, on GitHub', 42, 480);
    c.restore();
  },
];
