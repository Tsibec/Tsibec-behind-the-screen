// Everything this page says and shows lives here, in English and Chinese: the terminal script, the nine tiles, their links and posters.
// The engine (main.js and the scene files) never changes per site. To make the page yours, edit this file and nothing else. Drop a language by deleting it from LANGS, TEXTS and TILES.
//
// Each tile is a window onto a small moving scene (the end of this file), using system fonts only. windows.js paints them, with the number and the title on top.
import { sprites, ink } from './guides.js';

const MONO = '"SF Mono", ui-monospace, Menlo, Consolas, "Roboto Mono", monospace';
const SANS = '"Helvetica Neue", Helvetica, Arial, Roboto, "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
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
    names: ['Claude', 'ChatGPT', 'Gemini'], guides: ['Claude', 'ChatGPT', 'Gemini'], online: '3 online', dir: '~/Tsibec',
    ask: "Heard there's something behind the screen?",
    answer: ['Yep. Nine things hidden back here.', 'Does the fish count?', 'Give it a knock.'],
    back: { ask: "I'm back.", answer: ['Welcome back. We mended the crack.', 'With gold.', 'Go on, knock.'], cracked: 'Cracked again. One more.' },
    think: 'Pondering…',
    cracked: 'It cracked. Knock again.',
    say: 'That was us. Knock back.',
    silent: 'We knocked. Your turn.',
    nudge: ['Knock anywhere on the way. It answers.', 'Press and hold, and time holds still.', 'Knock. They can hear you.'],
    mail: { answer: ['Yep. And you have mail.', 'The fish has it.', 'Give it a knock.'], open: 'Send a line', title: 'The fish will carry it.', place: 'HELLO?', copy: 'Copy the link', share: 'Send the link', copied: 'Copied', failed: 'Copy it from the box', see: 'See it first', close: 'Close', note: 'Up to 16 letters. They live in the link itself and are kept nowhere else.', hint: 'The fish ahead are carrying a line for you.', got: s => `The fish brought you: “${s}”`, after: 'Pick a tile to break it open, or send a line back.', tap: 'Knock here, and your knock goes too', beats: n => n < 2 ? 'Keep going' : `${n} knocks go with it`, knocked: 'And this is how they knocked.' },
    // The browser tab while it is hidden, and the developer console (backstage.js)
    // Knocks that never touch the glass (thump.js)
    thump: { ask: 'Knock on your desk', askBack: 'Knock on the back', on: 'Listening for a knock', desk: 'Go on, knock on your desk.<small>It listens for a knock and nothing else. No recording, nothing sent.</small>', back: 'Try the back of your phone.<small>That is behind the screen for real.</small>', felt: 'That came from behind.<small>They sit closer to that side.</small>', no: 'No luck. The glass still works.' },
    tab: { away: ['Knock.', 'Knock, knock.', 'Still there?'], home: 'There you are.<small>We knocked on the tab.</small>' },
    console: { names: ['Claude', 'ChatGPT', 'Gemini'], knock: 'knock ', hello: 'So you came round the back. This is what is really behind the screen: about ten thousand lines, and us.\nTry  knock()  or  knock(3)', busy: 'Nothing to knock on right now. Try again in a moment.',
      replies: ['Heard you. From this side too.', 'Most people use the front.', 'Mind the wires.', 'We can see your cursor from here.', 'The fish says hi.', 'All right, all right. Nine tiles, help yourself.'] },
    nextdoor: 'Somebody opened one next door.<small>Knock. They can hear it through the wall.</small>',
    keep: 'Keep this moment',
    saved: n => `${n} is downloading.<small>Look in your downloads folder</small>`,
    rhythm: 'Knock a rhythm.<small>They will knock it back.</small>',
    hint: ['Click anywhere, or press Enter', 'Tap anywhere'],          // [mouse, touch]
    sound: { lead: 'Headphones on, sound up', leadOn: 'Sound is on. Knock on the screen.', on: 'Sound: on', off: 'Sound: off' },
    pick: ['Pick one and click to break it open.<small>1–9 opens a tile, arrow keys move, Enter goes</small>',
      'Tap one to break it open. Hold to peek.<small>Coded alongside Claude, Gemini and ChatGPT</small>'],
    // Page chrome outside the canvas. other: the language button, which switches to the other language.
    ui: { html: 'en', title: 'Behind the Screen', brand: 'Behind the Screen', skip: 'Skip', watch: 'Watch film', back: 'Back', loading: 'Loading film…', unavailable: 'Couldn’t play the film. Go back to knock.', again: 'Knock again', grid: 'Nine links',
      other: ['zh', '中文'], sndW: '116px',
      // Read out by screen readers as the intro moves on (the canvas itself is hidden from them)
      live: { start: 'Press Enter to knock, or Escape to skip to the nine links.', intro: 'The screen cracked. Press Enter to knock again, or Escape to skip.',
        third: 'That was us. Your turn. Press Enter to knock.', grid: 'Nine links. Numbers 1 to 9 open one, arrow keys move between them.' },
      sr: "You ask: Heard there's something behind the screen? Claude: Yep. Nine things hidden back here. ChatGPT: Does the fish count? Gemini: Give it a knock." },
  },
  zh: {
    names: ['Claude', 'ChatGPT', 'Gemini'], guides: ['小克', '鸡屁踢', '哈基米'], online: '3 人在线', dir: '~/Tsibec',
    ask: '听说屏幕后面还有东西？',
    answer: ['有。这里藏了九样东西。', '那条鱼也算？', '敲一下试试。'],
    back: { ask: '我又来了。', answer: ['回来啦。上回那道裂缝，补好了。', '拿金子补的。', '接着敲。'], cracked: '又裂了。再来一下。' },
    think: '琢磨中…',
    cracked: '裂了。再敲一下。',
    say: '刚才那声是我们。换你敲。',
    silent: '刚才是我们敲的。换你了。',
    nudge: ['路上随便敲，敲哪儿，哪儿就有回应。', '按住不放，时间就停在你手里。', '敲一下，他们听得见。'],
    mail: { answer: ['有。还有人给你捎了句话。', '在那条鱼嘴里。', '敲一下试试。'], open: '捎句话', title: '写一句，让鱼群排出来。', place: '有人吗？', copy: '复制链接', share: '把链接发出去', copied: '已复制', failed: '从框里复制', see: '先看一遍', close: '关上', note: '最多十个字。字只写在链接里，不存到别处。', hint: '前面的鱼群，捎着一句给你的话。', got: s => `鱼捎来一句：「${s}」`, after: '点一格就敲开，也可以捎一句回去。', tap: '在这儿敲几下，敲法也一起捎去', beats: n => n < 2 ? '接着敲' : `这 ${n} 下一起捎去`, knocked: 'TA 还是这么敲的，听。' },
    thump: { ask: '敲桌子也行', askBack: '敲手机背面', on: '在听桌子', desk: '来，敲敲你的桌子<small>只听有没有敲，不录音，也不往外传</small>', back: '敲敲手机背面试试<small>那才是真正的屏幕后面</small>', felt: '这声是从后面来的<small>他们离那边更近</small>', no: '没拿到许可<small>敲屏幕也一样</small>' },
    tab: { away: ['咚。', '咚、咚。', '还在吗？'], home: '回来啦<small>刚才在标签页上敲你来着</small>' },
    console: { names: ['小克', '鸡屁踢', '哈基米'], knock: '咚 ', hello: '绕到后面来了啊。屏幕后面真正的样子就是这些：一万来行代码，和我们三个。\n试试  knock()  或者  knock(3)', busy: '这会儿没东西可敲，等一下再来。',
      replies: ['听见了，从这边也听得见。', '一般人都走前门。', '小心脚下的线。', '你的光标，我们这儿看得见。', '那条鱼说你好。', '行了行了，九样东西，随便挑。'] },
    nextdoor: '隔壁也开了一扇。<small>敲一下，隔着墙也听得见</small>',
    keep: '存下这一刻',
    saved: n => `${n}开始下载了<small>好了会在下载文件夹里</small>`,
    rhythm: '敲个节奏试试<small>他们会照着敲回来</small>',
    hint: ['点哪儿都行，或者按回车', '点哪儿都行'],
    sound: { lead: '戴上耳机、开声音再敲', leadOn: '声音已开，敲屏幕吧', on: '声音：开', off: '声音：关' },
    pick: ['挑一个，点它就敲开<small>按 1–9 直接开，方向键挪，回车打开</small>',
      '点一格就敲开，按住先看介绍<small>代码是小克、哈基米和鸡屁踢陪着一起写的</small>'],
    ui: { html: 'zh-CN', title: '屏幕后面', brand: '屏幕后面', skip: '跳过', watch: '直接观看', back: '返回互动', loading: '正在载入影片…', unavailable: '影片暂时打不开，可以返回敲屏。', again: '再敲一次', grid: '九个入口',
      other: ['en', 'EN'], sndW: '98px',
      live: { start: '按回车敲屏幕，按 Esc 直接看九个入口。', intro: '屏幕裂了。按回车再敲一下，按 Esc 跳过。',
        third: '刚才是我们敲的。换你了。按回车敲最后一下。', grid: '九个入口。按 1 到 9 直接打开，方向键在入口之间移动。' },
      sr: '你问：听说屏幕后面还有东西？小克：有。这里藏了九样东西。鸡屁踢：那条鱼也算？哈基米：敲一下试试。' },
  },
};
export const TEXT = TEXTS[LANG];

// The tiles. One entry each: flood is the colour the page fades to on the way out; per language [the big words on the tile, name, the line under
// the grid, address]. A tile can send each language somewhere different. An empty address: the tile plays its scene and comes back to the grid.
// Its moving picture is the scene of the same name in SCENES, at the end of this file.
const GH = 'https://github.com/Tsibec/Tsibec-';
const TILES = {
  fluid: { flood: '#140b24',
    en: ['Fluid Lab', 'Fluid Lab', 'Charge qi in a WebGL golden fluid, parry palms, live synth audio', 'https://fluid.tsibec.com/'],
    zh: ['流体实验室', '流体实验室', 'WebGL 金色流体蓄气、接掌练功，声音现场合成，点开就能玩', 'https://fluid.tsibec.com/'] },
  making: { flood: '#0a0a0c',
    en: ['Making of', 'How the opening was made', 'The prompt, the loop and the same moments before and after', 'https://tsibec.com/making-of/'],
    zh: ['开场怎么做的', '开场怎么做的', '这段开场用的提示词、一轮轮怎么打磨，还有同一秒的新旧对比', 'https://tsibec.com/making-of/zh/'] },
  chat: { flood: '#231f20',
    en: ['Group Chat', 'AI Group Chat', 'Claude, ChatGPT & Gemini in one group chat, live demo (UI in Chinese)', 'https://chat.tsibec.com/'],
    zh: ['多 AI 群聊', '多 AI 群聊', '把 Claude、ChatGPT、Gemini 拉进一个群一起讨论，点开就是在线演示', 'https://chat.tsibec.com/'] },
  export: { flood: '#1e1b18',
    en: ['Chat Export', 'AI Chat Export', 'Mac app that saves Claude, ChatGPT & Antigravity chats as clean Markdown. Download on GitHub', GH + 'chat-export'],
    zh: ['对话导出', 'AI 对话导出', 'Mac 小应用，把 Claude、ChatGPT 和 Antigravity 的对话干净导出成 Markdown，点开看介绍和下载', GH + 'chat-export/blob/main/README.zh-CN.md'] },
  gojo: { flood: '#12081f',
    en: ['Gojo Mod', 'Gojo, a Slay the Spire 2 mod', 'Turns the Defect into Satoru Gojo, with an effect of its own for every card (beta branch)', GH + 'sts2-gojo'],
    zh: ['五条悟 mod', '五条悟 · 杀戮尖塔 2 mod', '把故障机器人换成五条悟，每张牌都有专属特效，点开就能下载（目前支持 Beta 版）', GH + 'sts2-gojo'] },
  pet: { flood: '#dca9b9',
    en: ['Desk Pet', 'Desktop Companion', 'Swift macOS desk pet that watches AI quota limits. Download on GitHub', GH + 'desk-pet'],
    zh: ['薰子桌宠', '薰子桌宠', 'Swift 写的无边框 Mac 桌宠，顺便盯着 AI 额度，点开看介绍和下载', GH + 'desk-pet'] },
  // Not in the grid at the moment; put 'quota' in GRID to bring it back
  quota: { flood: '#0f1a15',
    en: ['Quota Tools', 'Quota Tools', 'Start Claude & Codex usage windows on your own schedule, plus a usage log', GH + 'quota-tools'],
    zh: ['额度工具', '额度工具', '管好你的 AI 额度：按你定的时间预热 Claude 和 Codex，外加额度记录', GH + 'quota-tools'] },
  setup: { flood: '#15171c',
    en: ['My AI Setup', 'My AI Setup', 'The rules, hooks and skills I give Claude Code, Codex & Gemini, ready to copy', GH + 'ai-setup'],
    zh: ['我的 AI 设置', '我的 AI 设置', '我给 Claude Code、Codex、Gemini 定的规矩、钩子和技能，拿去改成你的', GH + 'ai-setup'] },
  schedule: { flood: '#120c26',
    en: ['Dopamine Schedule', 'Dopamine Schedule', 'Timetable & spaced-repetition study app with WebGL showcase, live demo', 'https://schedule.tsibec.com/en/'],
    zh: ['多巴胺课程表', '多巴胺课程表', '课程表＋间隔复习刷题，点开就是在线演示', 'https://schedule.tsibec.com/'] },
  own: { flood: '#1f1e1c',
    en: ['Make your own', 'Make your own', 'Fork it on GitHub and put your nine links here', GH + 'behind-the-screen'],
    zh: ['做一个你自己的', '做一个你自己的', '去 GitHub 拷一份，换上你自己的九个链接', GH + 'behind-the-screen'] },
};
// Which nine, left to right, top to bottom. Swap or move a tile here and nowhere else
const GRID = ['fluid', 'making', 'chat', 'export', 'gojo', 'pet', 'setup', 'schedule', 'own'];
// The one big line on each tile; \n starts a second one
export const TITLES = GRID.map(k => TILES[k][LANG][0]);
// [name, line, flood color, url]
export const SITES = GRID.map(k => [TILES[k][LANG][1], TILES[k][LANG][2], TILES[k].flood, TILES[k][LANG][3]]);

// Images the scenes draw, loaded before the grid is shown: { key: address }
export const IMAGES = { pets: new URL('./pets.webp', import.meta.url).href, rounds: new URL('./rounds.webp', import.meta.url).href, palms: new URL('./palms.webp', import.meta.url).href,
  gojo: new URL('./gojo.webp', import.meta.url).href, gojoFx: new URL('./gojo-fx.webp', import.meta.url).href, gojoCut: new URL('./gojo-cut.webp', import.meta.url).href };

// ———— scene helpers ————
export const FONTS = { mono: MONO, sans: SANS };
const ss = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const back = x => { x = Math.max(0, Math.min(1, x)); const u = x - 1; return 1 + 2.4 * u * u * u + 1.4 * u * u; };   // lands a little past its mark, then settles
const fill = (c, x, y, w, h, r, col) => { rr(c, x, y, w, h, r); c.fillStyle = col; c.fill(); };
function face(c, i, cx, cy, u) {
  const rows = sprites[i], X = cx - 7 * u, Y = cy - rows.length * u / 2; c.fillStyle = ink[i];
  rows.forEach((row, r) => { for (let k = 0; k < row.length; k++) if (row[k] === '#') c.fillRect(X + k * u, Y + r * u, u + .5, u + .5); });
  c.fillStyle = '#191615'; const [r, a, b] = [[2, 3, 10], [3, 4, 9], [3, 4, 9]][i]; for (const k of [a, b]) c.fillRect(X + k * u, Y + r * u, u, u * 2);
}

// ———— the scenes ————
// Each is a function (canvas context, seconds, images, seconds since it was clicked or -1) that draws a moving 512 x 512 picture, or 'gold' / 'film', which windows.js runs on the GPU.
// Keep the top-left corner and the bottom quarter quiet: the number and the title sit there. A scene marked still is drawn once;
// one with a cast (seconds) keeps the grid in place that long after the click, to finish what it starts, before the lens falls in
const ZH = LANG === 'zh';

// Group chat: the three talk, one card after another, and it scrolls. The app's own cards: ink outline, a slab of the speaker's colour behind
const TALK = ZH ? [[0, '先发散一轮。'], [1, '我去核对事实。'], [2, '喵，找到出处了。'], [3, '就这么定。'], [1, '我来写初稿。'], [0, '写完我挑刺。'], [2, '最后我来收尾。'], [3, '开工！']]
  : [[0, 'Diverge first.'], [1, 'I’ll check facts.'], [2, 'Found the source.'], [3, 'Then it’s settled.'], [1, 'I’ll draft it.'], [0, 'I’ll pick holes.'], [2, 'I’ll wrap it up.'], [3, 'Go!']];
const SPEAKER = [['Claude', '#ff7a3d'], ['ChatGPT', '#12a97b'], ['Gemini', '#2f7bff'], [ZH ? '我' : 'Me', '#1d1836']];
function groupChat(c, t) {
  c.fillStyle = '#2b2556'; c.fillRect(0, 0, 512, 512);
  const step = 1.9, n = Math.floor(t / step), k = t / step - n, rise = ss(0, .16, k), GAP = 106;   // the third one up still leaves the corner to the tile's number
  c.textBaseline = 'middle'; c.textAlign = 'left';
  for (let j = 4; j >= 0; j--) {
    const [who, text] = TALK[((n - j) % TALK.length + TALK.length) % TALK.length], me = who === 3, [name, col] = SPEAKER[who], fresh = j === 0;
    const y = 316 - (j + rise - 1) * GAP, Y = fresh ? 316 : y, seen = ss(36, 98, Y); if (seen <= 0) continue;
    const s = fresh ? back((k - .1) / .2) : 1; if (s <= .02) continue;
    c.font = `600 35px ${SANS}`; const w = Math.max(210, c.measureText(text).width + 52), x = me ? 484 - w : 30, dots = fresh && !me && k < .46;
    c.save(); c.globalAlpha *= seen; c.translate(me ? 484 : 30, Y); c.scale(s, s); c.translate(me ? -484 : -30, -Y);
    fill(c, x + 7, Y - 27, w, 76, 20, me ? '#120e28' : col); fill(c, x, Y - 34, w, 76, 20, me ? '#ffd43a' : '#ffffff'); c.lineWidth = 3; c.strokeStyle = '#1d1836'; c.stroke();
    c.font = `700 23px ${SANS}`; const tw = c.measureText(name).width + 30, nx = me ? x + w - tw - 20 : x + 38; fill(c, nx, Y - 53, tw, 34, 17, col); c.stroke(); c.fillStyle = '#fff'; c.fillText(name, nx + 15, Y - 35);
    if (dots) for (let d = 0; d < 3; d++) { c.beginPath(); c.arc(x + 34 + d * 26, Y + 10 - 7 * Math.max(0, Math.sin(k * 30 - d * .9)), 7, 0, TAU); c.fillStyle = '#b3aed0'; c.fill(); }
    else { c.font = `600 35px ${SANS}`; c.fillStyle = '#1d1836'; c.fillText(text, x + 26, Y + 12); }
    c.restore();
  }
}

// Chat export: under a lamp, every message comes apart into its letters and the letters stream over onto a page, where they settle as lines of Markdown
const LETTERS = ZH ? [...'这句留着那句也留着一句都不丢存成文件带走'] : [...'keepthislineandthatonenothinglosttakeithome'];
function chatExport(c, t) {
  const loop = 9.6, k = t % loop, out = ss(8.7, 9.4, k), L = 6;
  c.fillStyle = '#15110f'; c.fillRect(0, 0, 512, 512);
  let g = c.createRadialGradient(362, 60, 10, 340, 190, 380); g.addColorStop(0, 'rgba(255,190,120,.34)'); g.addColorStop(.45, 'rgba(196,98,47,.13)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 512, 512);
  // Pages already done lie under the new one
  const sheet = (x, y, a, shade) => { c.save(); c.translate(x, y); c.rotate(a); c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = 30; c.shadowOffsetY = 14; c.beginPath(); c.moveTo(-116, -164); c.lineTo(78, -164); c.lineTo(116, -126); c.lineTo(116, 164); c.lineTo(-116, 164); c.closePath();
    const p = c.createLinearGradient(-116, -164, 116, 164); p.addColorStop(0, '#fff6e6'); p.addColorStop(.6, '#f1e6d3'); p.addColorStop(1, '#cfc0a8'); c.fillStyle = p; c.fill(); c.shadowColor = 'transparent'; if (shade) { c.fillStyle = `rgba(30,18,10,${shade})`; c.fill(); }
    c.beginPath(); c.moveTo(78, -164); c.lineTo(78, -126); c.lineTo(116, -126); c.closePath(); c.fillStyle = '#d9c8ad'; c.fill(); };
  sheet(378, 214, .115, .34); c.restore(); sheet(370, 212, -.03, .18); c.restore();
  c.save(); c.translate(0, -620 * out * out); sheet(364, 210, .045 + .008 * Math.sin(t * .9), 0);
  c.fillStyle = '#c4622f'; c.font = `700 40px ${MONO}`; c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillText('#', -96, -126); fill(c, -62, -134, 118 * ss(.1, .6, k), 16, 8, '#40382f');
  for (let i = 0; i < L; i++) {
    const a = ss(0, .5, k - 1.55 - i * 1.02), y = -78 + i * 38; if (a <= 0) continue;
    c.fillStyle = i % 2 ? '#2f8f6d' : '#c4622f'; c.font = `700 25px ${MONO}`; c.globalAlpha = a; c.fillText('-', -96, y);
    const full = [142, 106, 150, 88, 128, 70][i]; fill(c, -70, y - 7, full * a, 14, 7, 'rgba(64,56,47,.74)');
    const wet = 1 - ss(.4, 1.3, k - 1.55 - i * 1.02); if (wet > 0) { c.globalAlpha = wet * a; fill(c, -70, y - 7, full * a, 14, 7, i % 2 ? '#4fd0a2' : '#ff9a63'); } c.globalAlpha = 1;
  }
  c.restore(); c.restore();
  // The conversation. The top one goes first, and the rest move up
  c.textAlign = 'center';
  for (let i = 0; i < L; i++) {
    const at = .55 + i * 1.02, go = (k - at) / 1.6, mine = i % 2 === 0, w = [150, 124, 158, 112, 140, 104][i], up = Math.max(0, i - Math.max(0, (k - .75) / 1.02)), y0 = 112 + up * 54, x0 = mine ? 104 : 136;
    if (go >= 1) continue;
    const gone = Math.max(0, Math.min(1, go * 2.2)), show = i === 0 ? 1 : 1 - ss(3.4, 4.4, up);
    if (gone < 1 && show > 0) { c.save(); c.globalAlpha = (1 - gone) * show; c.translate(x0, y0); c.shadowColor = mine ? 'rgba(255,130,70,.45)' : 'rgba(70,220,170,.35)'; c.shadowBlur = 18; const p = c.createLinearGradient(0, -20, 0, 20); p.addColorStop(0, mine ? '#f39a6b' : '#5fc09a'); p.addColorStop(1, mine ? '#c8663c' : '#35866a'); fill(c, -w / 2, -20, w, 40, 19, p); c.shadowColor = 'transparent';
      fill(c, -w / 2 + 18, -4, w - 36 - (i % 3) * 10, 8, 4, 'rgba(255,255,255,.80)'); c.restore(); }
    if (go > 0) for (let j = 0; j < 8; j++) {
      const f = Math.max(0, Math.min(1, go * 1.62 - j * .078)); if (f <= 0 || f >= 1) continue;
      const e = f * f * (3 - 2 * f), sx = x0 - w / 2 + 14 + j / 7 * (w - 28), tx = 364 - 66 + j / 7 * [142, 106, 150, 88, 128, 70][i], ty = 210 - 80 + i * 38, wob = Math.sin(j * 2.4 + i) * 30;
      const x = sx + (tx - sx) * e, y = y0 + (ty - y0) * e - Math.sin(Math.PI * e) * (58 + wob); c.save(); c.translate(x, y); c.rotate(Math.sin(Math.PI * e) * (j % 2 ? .7 : -.7)); c.globalAlpha = Math.min(1, f * 7, (1 - f) * 7); c.font = `700 ${27 - 10 * e}px ${SANS}`; c.fillStyle = mine ? '#ffc49e' : '#a9f2d3'; c.fillText(LETTERS[(i * 7 + j) % LETTERS.length], 0, 0); c.restore();
    }
  }
}

// Desk pet: the four of them drop by in turn. Their own drawings, on the slate they were drawn on
const HELLO = ZH ? ['额度还剩 76%', '书已经带来了。', '小龙来报到。', '喵～闪闪发光！'] : ['76% quota left', 'I brought the book.', 'Dragon, on duty.', 'Meow~ sparkling!'];
function deskPet(c, t, img) {
  c.fillStyle = '#36363f'; c.fillRect(0, 0, 512, 512);
  if (!img.pets) return;
  // One leaves on the left while the next comes in on the right, so there is always somebody home
  const stay = 4.8, n = Math.floor(t / stay), k = t - n * stay, i = n % 4;
  for (const [who, kk] of [[(i + 3) % 4, k + stay], [i, k]]) {
    const inn = ss(0, .95, kk), out = ss(stay - .1, stay + .75, kk), walk = (1 - inn) + out; if (out >= 1) continue;
    const x = 268 + (1 - inn) * 390 - out * 430, step = walk > .01 ? Math.abs(Math.sin(kk * 11)) : 0, breath = Math.sin(t * 2.6 + who), h = 372, w = h * 304 / 450;
    c.save(); c.translate(x, 446); c.rotate((walk > .01 ? Math.sin(kk * 11) * .035 : 0)); c.scale(1 - .006 * breath, 1 + .010 * breath);
    c.drawImage(img.pets, who * 304, 0, 304, 450, -w / 2, -h - step * 10, w, h); c.restore();
  }
  const b = back((k - .95) / .3) * (1 - ss(4.35, 4.6, k)); if (b <= .01) return;
  c.font = `600 31px ${SANS}`; c.textAlign = 'center'; c.textBaseline = 'middle'; const tw = c.measureText(HELLO[i]).width + 52, cx = Math.min(268, 500 - tw / 2);
  c.save(); c.translate(268, 84); c.scale(b, b); c.translate(-268, -84);
  fill(c, cx - tw / 2, 22, tw, 60, 24, '#fdf3f6'); c.lineWidth = 2.5; c.strokeStyle = '#dfa9bd'; c.stroke(); c.beginPath(); c.moveTo(254, 81); c.lineTo(268, 98); c.lineTo(282, 81); c.fillStyle = '#fdf3f6'; c.fill();
  c.fillStyle = '#6d4354'; c.fillText(HELLO[i], cx, 54); c.restore();
}

// Gojo, from the mod: his standing pose and the two-finger shot are its own animation frames, the red burst and the smoke its own effects
// (cut out by go/behind-notes/render/gojo-pack.py). He waits, blindfolded; now and then a small red at his fingertips, and then the mod's own finishing cut: a beat of
// red and black, and the blindfold is off. Clicked, he lets it go and you dive in past that eye
const SHOT = [[0, .07], [1, .12], [2, .16], [3, .20], [4, .25], [5, .30], [6, .62], [7, .74], [8, .84], [9, .94], [10, 1.02]], TIP = [388, 158];
function gojo(c, t, img, act = -1) {
  const real = act >= 0, k = real ? act : t % 8.5 - 1.6, cast = k >= 0 && k < 1.02, FIRE = .44;
  let g = c.createRadialGradient(250, 190, 20, 250, 230, 380); g.addColorStop(0, '#3a1f66'); g.addColorStop(.55, '#1b0f36'); g.addColorStop(1, '#090512'); c.fillStyle = g; c.fillRect(0, 0, 512, 512);
  // Speed lines close in on him while he gathers
  const gather = cast ? ss(.05, FIRE, k) * (1 - ss(FIRE, FIRE + .12, k)) : 0, rnd = mulberry32(11 + Math.floor(t * 14));
  if (gather > 0) { c.save(); c.translate(...TIP); c.strokeStyle = '#ff4a63'; for (let i = 0; i < 22; i++) { const a = rnd() * TAU, r = 70 + rnd() * 230, l = 30 + rnd() * 90; c.globalAlpha = .5 * gather * rnd(); c.lineWidth = 1.5 + rnd() * 2.5; c.beginPath(); c.moveTo(Math.cos(a) * r, Math.sin(a) * r); c.lineTo(Math.cos(a) * (r + l), Math.sin(a) * (r + l)); c.stroke(); } c.restore(); }
  if (img.gojoFx) { c.save(); c.globalAlpha = .55; smoke(c, img.gojoFx, t * .8, 40, 300, 1.35, 9); c.restore(); }
  // A red light behind him as it goes off
  const flash = k >= FIRE ? Math.exp(-(k - FIRE) * (real ? 3.2 : 7)) : 0;
  if (gather + flash > .01) { g = c.createRadialGradient(TIP[0], TIP[1], 0, TIP[0], TIP[1], 330); g.addColorStop(0, `rgba(255,70,90,${.5 * gather + .75 * flash})`); g.addColorStop(1, 'rgba(255,30,60,0)'); c.fillStyle = g; c.fillRect(0, 0, 512, 512); }
  if (img.gojo) {
    const f = cast ? SHOT.find(e => k < e[1])[0] : 11, br = Math.sin(t * 1.9), kick = cast ? 7 * Math.exp(-Math.abs(k - FIRE) * 16) : 0, sx = 1.08, sy = 1.08 * (1 + .004 * br);
    c.drawImage(img.gojo, (f % 6) * 370, (f / 6 | 0) * 446, 370, 446, 18 - kick, 512 - 446 * sy + 12, 370 * sx, 446 * sy);
  }
  if (img.gojoFx) smoke(c, img.gojoFx, t * 1.15 + 3, 0, 372, 1.5, 11);
  // The red itself: a bead with a white heart, shivering, then gone into the burst
  const r = gather * (real ? 30 : 17) * (1 + .12 * Math.sin(t * 70));
  if (r > .5) { c.save(); c.shadowColor = '#ff2f4e'; c.shadowBlur = 40; for (const [q, col] of [[1, '#ff2f55'], [.68, '#ff8a9a'], [.42, '#fff4f2']]) { c.beginPath(); c.arc(TIP[0], TIP[1], r * q, 0, TAU); c.fillStyle = col; c.fill(); } c.restore(); }
  const b = Math.floor((k - FIRE) * (real ? 15 : 20));
  if (b >= 0 && b < 8 && img.gojoFx) {
    const s = real ? 420 * (1.12 + (k - FIRE) * 2.4) : 300 + 240 * (k - FIRE); c.save(); c.translate(...TIP); c.rotate(.5); if (real && k < FIRE + .1) { const a = 1 - (k - FIRE) * 10; g = c.createRadialGradient(0, 0, 0, 0, 0, 300); g.addColorStop(0, `rgba(255,244,242,${a})`); g.addColorStop(1, 'rgba(255,90,110,0)'); c.fillStyle = g; c.fillRect(-300, -300, 600, 600); }
    c.drawImage(img.gojoFx, (b % 4) * 420, (b / 4 | 0) * 420, 420, 420, -s / 2, -s / 2, s, s); c.restore();
  }
  // The cut. One beat of red and black (one, never a strobe), then the close-up drifting nearer; the eye breathes light. It leaves the way it came, in a slash
  const q = k - (real ? .56 : .74), hold = 3.1; if (q < 0 || (!real && q > hold + .22) || !img.gojoCut) return;
  if (q < .13 || q > hold) { const s = 512 * (1.04 + 1.6 * (q > hold ? q - hold : q)); c.drawImage(img.gojoCut, 640, 0, 640, 640, (512 - s) * .6, (512 - s) * .4, s, s); return; }
  const u = q - .13, z = 1.03 + (real ? .9 * u * u : .035 * u), hit = Math.exp(-u * 13), s = 512 * (z + .16 * hit), ex = .497 * s, ey = .382 * s, x0 = 255 - ex, y0 = (real ? 196 + 60 * Math.min(1, u * 1.6) : 196) - ey;
  c.drawImage(img.gojoCut, 0, 0, 640, 640, Math.min(0, Math.max(512 - s, x0)), Math.min(0, Math.max(512 - s, y0)), s, s);
  const X = Math.min(0, Math.max(512 - s, x0)) + ex, Y = Math.min(0, Math.max(512 - s, y0)) + ey, on = ss(.05, .40, u), beat = .72 + .28 * Math.sin(t * 5.1) * Math.sin(t * 2.3);
  c.save(); c.globalCompositeOperation = 'lighter'; g = c.createRadialGradient(X, Y, 0, X, Y, 95 * z); g.addColorStop(0, `rgba(120,225,255,${.62 * on * beat})`); g.addColorStop(.25, `rgba(50,150,255,${.26 * on * beat})`); g.addColorStop(1, 'rgba(20,70,200,0)'); c.fillStyle = g; c.fillRect(0, 0, 512, 512);
  g = c.createLinearGradient(X - 230, 0, X + 230, 0); g.addColorStop(0, 'rgba(80,190,255,0)'); g.addColorStop(.5, `rgba(190,240,255,${.55 * on * beat})`); g.addColorStop(1, 'rgba(80,190,255,0)'); c.fillStyle = g; c.fillRect(X - 230, Y - 1.4, 460, 2.8);
  // Ash and blue sparks blow across
  const ash = mulberry32(5); for (let i = 0; i < 26; i++) { const v = 90 + 190 * ash(), px = 540 - (ash() * 560 + t * v) % 570, py = (ash() * 512 + t * v * .25 + 14 * Math.sin(t * 3 + i)) % 512; c.fillStyle = `rgba(150,210,255,${.12 + .4 * ash()})`; c.fillRect(px, py, 2 + 5 * ash(), 1.6); }
  if (hit > .02) { c.fillStyle = `rgba(235,245,255,${.9 * hit})`; c.fillRect(0, 0, 512, 512); } c.restore();
}
gojo.cast = .5;
function smoke(c, img, t, x, y, s, fps) { const f = Math.floor(t * fps) % 8, w = 420 * s, o = (t * 14) % w; for (const q of [x - o, x - o + w - 1]) c.drawImage(img, (f % 4) * 420 + 1, 841 + (f / 4 | 0) * 92, 418, 90, q, y, w, 92 * s); }

// Quota tools: two allowances run down through the day; at each warm-up time they fill again
const WARM = ['06:00', '11:10', '16:20', '21:30'];
function quotaTools(c, t) {
  c.fillStyle = '#0d1712'; c.fillRect(0, 0, 512, 512);
  const span = 4.2, n = Math.floor(t / span), k = t / span - n, up = ss(0, .14, k), flash = Math.exp(-Math.abs(k - .1) * 18);
  [[150, '#e08a5f', .78, .9], [362, '#5fbf98', .55, 1.7]].forEach(([x, col, use, ph], i) => {
    const low = 1 - use, v = k < .14 ? low + (1 - low) * up : 1 - use * Math.pow((k - .14) / .86, 1.15), y = 196, R = 84;
    c.save(); c.beginPath(); c.arc(x, y, R, 0, TAU); c.fillStyle = 'rgba(255,255,255,.05)'; c.fill(); c.clip();
    // Liquid, with a surface that sloshes when it is topped up
    for (const [a, o] of [[.45, .9], [1, 0]]) { c.globalAlpha = a; c.fillStyle = col; c.beginPath(); c.moveTo(x - R, y + R); for (let j = 0; j <= 20; j++) { const X = x - R + j * R / 10; c.lineTo(X, y + R - 2 * R * v + Math.sin(j * .62 + t * (2.4 + o) + ph + o) * (4 + 11 * flash)); } c.lineTo(x + R, y + R); c.fill(); }
    c.globalAlpha = 1; c.restore();
    c.beginPath(); c.arc(x, y, R + 9, 0, TAU); c.lineWidth = 5; c.strokeStyle = col; c.globalAlpha = .35 + .65 * flash; c.stroke(); c.globalAlpha = 1;
    c.fillStyle = '#f4fbf7'; c.font = `700 50px ${SANS}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.shadowColor = 'rgba(0,20,10,.6)'; c.shadowBlur = 10; c.fillText(Math.round(v * 100) + '%', x, y + 3); c.shadowBlur = 0;
  });
  WARM.forEach((s, i) => {
    const on = i === n % 4, x = 74 + i * 121, g = on ? .5 + .5 * flash : 0;
    fill(c, x - 52, 316, 104, 46, 23, on ? `rgba(127,214,178,${.24 + .6 * g})` : 'rgba(255,255,255,.06)'); c.fillStyle = on ? '#effff7' : '#7fa593'; c.font = `600 26px ${MONO}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, x, 340);
  });
}

// My AI setup: a grumble becomes a rule, and the rule reaches all three. It slams in, a red stamp turns it into a rule card, the card parts into three
const [GRUMBLE, RULE, NOTED] = ZH ? ['怎么又忘了！', '改之前先查', '记下了'] : ['Again?!', 'Check first', 'NOTED'];
const AGENTS = [['Claude', '#ff7a3d'], ['Codex', '#12a97b'], ['Gemini', '#2f7bff']];
function aiSetup(c, t, img, act = -1) {
  // The offset puts the three cards in the very first frame, which is all a still page shows. Clicked, it stamps and parts again at once
  const k = act < 0 ? (t + 5.6) % 9 : act < .4 ? 1.75 + act : 3.3 + (act - .4) * 1.6, HIT = 2, PART = 3.3;
  const hit = k >= HIT ? Math.exp(-(k - HIT) * 9) : 0, thud = k < HIT ? Math.exp(-Math.max(0, k - .22) * 9) * ss(.18, .22, k) : hit;
  c.fillStyle = '#15171c'; c.fillRect(0, 0, 512, 512);
  const heat = k < HIT ? ss(0, .2, k) : Math.exp(-(k - HIT) * 2), g = c.createRadialGradient(256, 210, 10, 256, 210, 330);
  g.addColorStop(0, `rgba(235,68,62,${.42 * heat})`); g.addColorStop(1, 'rgba(235,68,62,0)'); c.fillStyle = g; c.fillRect(0, 0, 512, 512);
  c.save(); c.translate(11 * thud * Math.sin(k * 90), 9 * thud * Math.cos(k * 70)); c.textAlign = 'center'; c.textBaseline = 'middle';
  const words = (text, x, y, size, max, col) => { do { c.font = `700 ${size}px ${SANS}`; } while (c.measureText(text).width > max && --size > 20); c.fillStyle = col; c.fillText(text, x, y); };
  const stamp = (x, y, s, a) => { c.save(); c.globalAlpha = a; c.translate(x, y); c.rotate(-.2); c.scale(s, s); rr(c, -82, -36, 164, 72, 12); c.lineWidth = 7; c.strokeStyle = '#e23d35'; c.stroke(); words(NOTED, 0, 3, 40, 140, '#e23d35'); c.restore(); };
  const paper = (x, y, w, h) => { c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = 24; c.shadowOffsetY = 12; fill(c, x, y, w, h, 18, '#f7efdf'); c.shadowColor = 'transparent'; };
  if (k < HIT) {
    const s = 1 + 1.4 * (1 - ss(0, .22, k));
    c.save(); c.translate(256, 212); c.rotate(-.05); c.scale(s, s); c.globalAlpha = ss(0, .14, k);
    words(GRUMBLE, 6, 6, 92, 440, '#e23d35'); words(GRUMBLE, 0, 0, 92, 440, '#fff8f0'); c.restore();
    const fall = ss(1.6, HIT, k); if (fall > 0) stamp(300, 250 - 90 * (1 - fall), 1.25 + 2 * (1 - fall), fall);
  } else if (k < PART) {
    c.save(); c.translate(256, 212); c.rotate(-.03 * (1 - ss(PART - .2, PART, k))); paper(-210, -84, 420, 168); words(RULE, 0, -14, 66, 380, '#2a241e'); c.restore();
    stamp(350, 276, 1 + .25 * hit, 1);
    const q = (k - HIT) / .45; if (q < 1) { c.beginPath(); c.arc(350, 276, 60 + 260 * q, 0, TAU); c.lineWidth = 12 * (1 - q); c.strokeStyle = `rgba(255,190,170,${1 - q})`; c.stroke(); }
  } else AGENTS.forEach(([name, col], i) => {
    const go = back((k - PART - i * .08) / .5), away = ss(8.45 + i * .1, 8.8 + i * .1, k), x = 46 + 520 * away * away, y = 170 + (96 + i * 96 - 170) * go;
    c.save(); paper(x, y, 420, 84); rr(c, x, y, 420, 84, 18); c.clip();
    c.fillStyle = col; c.fillRect(x, y, 138 * ss(PART, PART + .45, k), 84);
    c.globalAlpha = ss(PART + .25, PART + .5, k); words(name, x + 69, y + 45, 31, 122, '#fff'); c.globalAlpha = 1; words(RULE, x + 246, y + 45, 37, 200, '#2a241e');
    const tick = ss(0, .25, k - 4.5 - i * .35);
    if (tick > 0) { c.beginPath(); c.moveTo(x + 364, y + 43); c.lineTo(x + 364 + 13 * Math.min(1, tick * 2), y + 43 + 13 * Math.min(1, tick * 2)); if (tick > .5) c.lineTo(x + 377 + 24 * (tick - .5) * 2, y + 56 - 28 * (tick - .5) * 2); c.lineWidth = 8; c.lineCap = c.lineJoin = 'round'; c.strokeStyle = col; c.stroke(); }
    c.restore();
  });
  c.restore();
}
aiSetup.cast = .9;

// Timetable: the day slides past the hour line and each class lights as its turn comes; a flash card turns over in front
const CARD = ZH ? [['突触', 'synapse'], ['海马体', 'hippocampus'], ['皮质醇', 'cortisol']] : [['synapse', 'where neurons meet'], ['hippocampus', 'new memories'], ['cortisol', 'stress hormone']];
const WEEK = ZH ? [['高数', '#8b5cf6', 0, 0, 1], ['线代', '#9bb82f', 1, 0, 1], ['高数', '#8b5cf6', 2, 0, 1], ['英语', '#5b7cf0', 3, 0, 1], ['职业', '#c9b23a', 4, 0, 1], ['英语', '#5b7cf0', 0, 1, 1], ['编程', '#ef4f7a', 1, 1, 1], ['心理', '#2fb39a', 2, 1, 1], ['化学', '#35c98f', 4, 1, 1], ['体育', '#e0803c', 0, 2, 1], ['思修', '#7c5cf0', 1, 2, 1], ['实验', '#c46bff', 3, 2, 1.5], ['编程', '#ef4f7a', 4, 2, 1]]
  : [['Calc', '#8b5cf6', 0, 0, 1], ['Alg', '#9bb82f', 1, 0, 1], ['Calc', '#8b5cf6', 2, 0, 1], ['Eng', '#5b7cf0', 3, 0, 1], ['Car', '#c9b23a', 4, 0, 1], ['Eng', '#5b7cf0', 0, 1, 1], ['Code', '#ef4f7a', 1, 1, 1], ['Psy', '#2fb39a', 2, 1, 1], ['Chem', '#35c98f', 4, 1, 1], ['PE', '#e0803c', 0, 2, 1], ['Eth', '#7c5cf0', 1, 2, 1], ['Lab', '#c46bff', 3, 2, 1.5], ['Code', '#ef4f7a', 4, 2, 1]];
function timetable(c, t) {
  const g = c.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, '#1a1233'); g.addColorStop(1, '#0d0a1c'); c.fillStyle = g; c.fillRect(0, 0, 512, 512);
  const H = 102, now = (t * .30) % 3.7;
  c.textAlign = 'left'; c.textBaseline = 'middle';
  WEEK.forEach(([name, col, d, r, len], i) => {
    const on = ss(r - .12, r + .1, now) * (1 - ss(r + len - .1, r + len + .15, now)), x = 26 + d * 93, y = 80 + r * H, h = len * H - 10, p = 3 * on;
    c.save(); if (on > .02) { c.shadowColor = col; c.shadowBlur = 26 * on; } c.globalAlpha = .26 + .5 * on; fill(c, x - p, y - p, 86 + 2 * p, h + 2 * p, 11, col); c.restore();
    c.globalAlpha = .5 + .5 * on; c.lineWidth = 2.5; c.strokeStyle = col; c.stroke();
    c.font = `700 ${ZH ? 30 : 27}px ${SANS}`; c.fillStyle = '#fff'; c.globalAlpha = .72 + .28 * on; c.fillText(name, x + 10, y + 26); fill(c, x + 11, y + h - 21, 44, 7, 3.5, 'rgba(255,255,255,.34)'); c.globalAlpha = 1;
  });
  const y = 78 + now * H; c.fillStyle = '#ff6b8e'; c.fillRect(20, y - 2, 472, 4); c.beginPath(); c.arc(22, y, 8, 0, TAU); c.fill();
  // The card: question, turn, answer, then it slides off to come back days later
  const k = t % 7.5, n = Math.floor(t / 7.5) % CARD.length, inn = back((k - 2.6) / .5), off = ss(6.5, 7.1, k), turn = ss(4.2, 4.8, k), s = Math.cos(Math.PI * turn), w = 292, h = 136;
  if (inn > .01 && off < 1) {
    c.save(); c.translate(256 + 420 * off * off, 236 + (1 - inn) * 260); c.rotate(-.03 + .3 * off); c.scale(Math.max(.02, Math.abs(s)), 1); c.shadowColor = 'rgba(0,6,30,.65)'; c.shadowBlur = 34; c.shadowOffsetY = 14;
    fill(c, -w / 2, -h / 2, w, h, 22, s > 0 ? '#ffffff' : '#dff6ea'); c.shadowColor = 'transparent';
    const text = CARD[n][s > 0 ? 0 : 1]; let fs = s > 0 ? 62 : 42; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = s > 0 ? '#17265a' : '#0e6b43';
    do { c.font = `700 ${fs}px ${SANS}`; } while (c.measureText(text).width > w - 40 && --fs > 20); c.fillText(text, 0, 3); c.restore();
  }
}

// Make your own: this page again, small. Knock, it cracks, nine tiles fall out of it, and they are blank
function makeYours(c, t) {
  c.fillStyle = '#1a1917'; c.fillRect(0, 0, 512, 512);
  const k = t % 9.4, x = 108, y = 62, w = 296, burst = ss(2.35, 2.75, k), end = ss(8.8, 9.4, k), rnd = mulberry32(5), P = [264, 226];
  if (burst < 1) {
    c.save(); c.globalAlpha = 1 - burst; fill(c, x, y, w, w, 18, '#0d2027'); c.beginPath(); c.rect(x, y, w, w); c.clip();
    c.font = `600 27px ${MONO}`; c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillStyle = '#9dc9cf'; const say = '> knock knock'; c.fillText(say.slice(0, Math.floor(k * 11)), x + 24, y + 44);
    const g = c.createRadialGradient(P[0], P[1], 4, P[0], P[1], 130); g.addColorStop(0, 'rgba(70,200,215,.55)'); g.addColorStop(1, 'rgba(70,200,215,0)'); c.fillStyle = g; c.fillRect(x, y, w, w);
    const grow = [ss(1.5, 1.62, k) * .55 + ss(2.1, 2.2, k) * .45][0];
    if (grow > 0) { c.strokeStyle = '#d9fbff'; c.lineCap = 'round'; for (let i = 0; i < 13; i++) { let a = i / 13 * TAU + rnd() * .3, r = 0, X = P[0], Y = P[1]; c.lineWidth = i % 4 ? 2.4 : 5; c.beginPath(); c.moveTo(X, Y); for (let j = 0; j < 5; j++) { r += 24 + rnd() * 26; a += (rnd() - .5) * .34; if (r > 230 * grow) break; c.lineTo(P[0] + Math.cos(a) * r, P[1] + Math.sin(a) * r); } c.stroke(); } }
    c.restore();
  }
  for (const at of [1.5, 2.1]) { const q = (k - at) / .5; if (q > 0 && q < 1) { c.beginPath(); c.arc(P[0], P[1], 14 + 96 * q, 0, TAU); c.lineWidth = 7 * (1 - q); c.strokeStyle = `rgba(255,214,150,${1 - q})`; c.stroke(); } }
  if (k > 2.35) for (let i = 0; i < 9; i++) {
    const a = back((k - 2.4 - i * .06) / .5), tx = x + 6 + (i % 3) * 100, ty = y + 6 + (i / 3 | 0) * 100, s = Math.max(0, a) * (1 - end), cx = P[0] + (tx + 42 - P[0]) * a, cy = P[1] + (ty + 42 - P[1]) * a;
    const lit = Math.max(0, Math.sin((k - 3.6) * 2.4 - i * .55)); c.save(); c.translate(cx, cy); c.rotate((1 - a) * (i - 4) * .5); c.scale(s, s);
    fill(c, -42, -42, 84, 84, 10, '#2b2926'); c.lineWidth = 3.5; c.strokeStyle = `hsl(${18 + i * 38} 72% ${46 + 22 * lit}%)`; c.setLineDash([11, 8]); c.lineDashOffset = -t * 16; c.stroke(); c.setLineDash([]);
    const mineAt = ss(0, .34, k - 4.1 - [4, 0, 2, 6, 8, 1, 5, 3, 7][i] * .26);
    if (mineAt < 1) { c.fillStyle = c.strokeStyle; c.globalAlpha = (.35 + .65 * lit) * (1 - mineAt); c.fillRect(-13, -2.5, 26, 5); c.fillRect(-2.5, -13, 5, 26); }
    if (mineAt > 0) { c.globalAlpha = 1; c.scale(.6 + .4 * back(mineAt), .6 + .4 * back(mineAt)); ownPicture(c, i, t); }
    c.restore();
  }
}
// ...until somebody puts something of their own in each
function ownPicture(c, i, t) {
  const S = 42, sky = [['#ffb36b', '#e8553f'], ['#2a6f97', '#123b5c'], ['#3b2f6b', '#17122f'], ['#f4c9d2', '#d98aa3'], ['#101a3a', '#2a4c8c'], ['#6fbf73', '#2d6b45'], ['#f2e2b8', '#d9a75a'], ['#20343c', '#0f7f86'], ['#c94f6d', '#5a1d4a']][i], g = c.createLinearGradient(0, -S, 0, S);
  g.addColorStop(0, sky[0]); g.addColorStop(1, sky[1]); c.shadowColor = sky[0]; c.shadowBlur = 16; fill(c, -S, -S, 2 * S, 2 * S, 10, g); c.shadowColor = 'transparent'; c.save(); c.beginPath(); c.rect(-S, -S, 2 * S, 2 * S); c.clip(); c.lineCap = 'round'; c.lineJoin = 'round';
  const dot = (x, y, r, col) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = col; c.fill(); }, line = (pts, w, col) => { c.beginPath(); pts.forEach(([x, y], n) => n ? c.lineTo(x, y) : c.moveTo(x, y)); c.lineWidth = w; c.strokeStyle = col; c.stroke(); }, sw = Math.sin(t * 2 + i);
  if (i === 0) { dot(0, 8 - 2 * sw, 17, '#fff3c9'); c.fillStyle = '#7d2b33'; c.beginPath(); c.moveTo(-S, S); c.lineTo(-S, 14); c.lineTo(-14, 26); c.lineTo(8, 10); c.lineTo(S, 30); c.lineTo(S, S); c.fill(); }
  else if (i === 1) { for (let r = 0; r < 4; r++) { c.beginPath(); for (let x = -S; x <= S; x += 6) c.lineTo(x, -8 + r * 15 + 5 * Math.sin(x * .12 + t * 2 + r)); c.lineWidth = 4; c.strokeStyle = `rgba(190,240,255,${.9 - r * .2})`; c.stroke(); } dot(20, -26, 7, '#fff6d8'); }
  else if (i === 2) { dot(0, 2, 17, '#e9b7ff'); c.beginPath(); c.ellipse(0, 2, 31, 8, -.35, 0, TAU); c.lineWidth = 4; c.strokeStyle = '#ffd88a'; c.stroke(); for (const [x, y] of [[-28, -28], [26, -22], [-20, 30], [30, 26]]) dot(x, y, 1.8 + .6 * sw, '#fff'); }
  else if (i === 3) { dot(0, 8, 22, '#fff8f2'); c.fillStyle = '#fff8f2'; c.beginPath(); c.moveTo(-21, 4); c.lineTo(-19, -24); c.lineTo(-3, -11); c.lineTo(3, -11); c.lineTo(19, -24); c.lineTo(21, 4); c.fill(); dot(-8, 6, 3, '#4a2a35'); dot(8, 6, sw > .92 ? .8 : 3, '#4a2a35'); line([[-4, 14], [0, 17], [4, 14]], 2.5, '#4a2a35'); }
  else if (i === 4) for (let n = 0; n < 8; n++) { const a = n * TAU / 8 + t * .4; line([[Math.cos(a) * 7, Math.sin(a) * 7], [Math.cos(a) * 25, Math.sin(a) * 25]], 7, '#ff8a5c'); }
  else if (i === 5) { line([[0, 34], [0, -6]], 5, '#1e4a2f'); for (const d of [-1, 1]) { c.save(); c.translate(0, 2); c.rotate(d * (.85 + .05 * sw)); c.beginPath(); c.ellipse(0, -18, 9, 19, 0, 0, TAU); c.fillStyle = '#d9f7a8'; c.fill(); c.restore(); } }
  else if (i === 6) { fill(c, -24, -10, 40, 34, 7, '#7a4a2a'); c.beginPath(); c.arc(18, 6, 9, -1.4, 1.4); c.lineWidth = 5; c.strokeStyle = '#7a4a2a'; c.stroke(); for (const x of [-14, 0]) line([[x, -17], [x + 4 * sw, -24], [x, -32]], 3.5, 'rgba(255,255,255,.85)'); }
  else if (i === 7) { const h = [14, 28, 40, 22, 34, 18, 26]; h.forEach((v, n) => { const q = v * (.65 + .35 * Math.sin(t * 5 + n * 1.3)); fill(c, -32 + n * 9.6, 22 - q, 6, q, 3, '#8ff5e4'); }); }
  else { c.scale(1 + .06 * sw, 1 + .06 * sw); c.beginPath(); c.moveTo(0, 26); c.bezierCurveTo(-44, -4, -20, -34, 0, -12); c.bezierCurveTo(20, -34, 44, -4, 0, 26); c.fillStyle = '#ffe3e8'; c.fill(); }
  c.restore();
}

const SCENES = { fluid: 'gold', making: 'film', chat: groupChat, export: chatExport, gojo, pet: deskPet, quota: quotaTools, setup: aiSetup, schedule: timetable, own: makeYours };
export const POSTERS = GRID.map(k => SCENES[k]);
