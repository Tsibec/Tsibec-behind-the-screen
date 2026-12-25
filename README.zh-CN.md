# 屏幕后面（Behind the Screen）

[English](README.md)

Claude、ChatGPT 和 Gemini 在终端里等你。敲两下，带着它们的三块玻璃沉入海中。鱼群会问你一句「有人吗」，然后你跟着它们冲出海面，变成鸟，穿过雷云和月球山脊，到了黑洞边缘，听听玻璃另一面传来的声音。最后一下由你敲。

**在线：**[tsibec.com](https://tsibec.com/)。戴上耳机，然后敲。

![屏幕后面：敲碎终端，穿过海、天、太空和黑洞，铸出九宫格](docs/opening.gif)

**开场是怎么做的：**[tsibec.com/making-of/zh](https://tsibec.com/making-of/zh/)，写了用的提示词、一轮轮怎么打磨，还有同一秒的新旧对比。

## 本地预览

```bash
python3 -m http.server 8830 --bind 127.0.0.1 --directory site
```

在仓库根目录运行上面的命令，然后打开[本地预览](http://127.0.0.1:8830/)。

## 改成你自己的

页面上显示的内容都在 `site/content.js`：每种语言的终端开场台词（`TEXTS`），每种语言的九格名字、一句话介绍和链接（`TILES`，所以同一格可以让中英文访客去不同的页面），金水颜色，还有每格里会动的 512x512 小画面（`SCENES`）。`GRID` 决定放哪九格、怎么排。

`site/index.html` 里还用普通 HTML 列了一遍九个链接，这样就算动画没跑起来，链接也能点。它们是从英文 `TILES` 抄过来的：改完以后运行 `node tools/sync-links.mjs`（加 `--check` 只比对不改）。

自定义九宫格只需改内容。开场动画由 Three.js 实时渲染，敲击之间的旅程共约 115 秒。

- `site/clock.js` 把剧情时间换算成播放秒数，画面和合成音效共用。
- `site/guides.js` 画出终端里的三位向导，`site/main.js` 负责互动、玻璃和九宫格。
- `site/ask.js`、`site/passage.js` 和 `site/storm.js` 分别负责鱼群拼的字、追着鸟群出水的鱼和风雨。`site/lunar.js` 为月面低飞生成地形，`site/space.js` 是星云、星系和黑洞。
- `site/inside.js` 是玻璃背面：第三下敲之前，你会从里面看到自己。
- `site/windows.js` 让九格变成会动的小窗，`site/mail.js` 是「捎句话」：敲出来的节奏和一句话都写在链接里，不经过任何服务器。
- `site/thump.js` 和 `site/raps.js` 听手机背面和桌面上的敲击。要先征得同意，声音只在本机当场判断，不录、不传。

## 月球表面

月面颜色和地形来自 [NASA 科学可视化工作室](https://svs.gsfc.nasa.gov/4720/) 发布的月球勘测轨道飞行器观测数据（LROC 和 LOLA）。月面的明暗按画面中太阳的方向实时计算。

## Three.js

`site/vendor/` 里是 Three.js r187（MIT，见 `THREE-LICENSE`）和页面用到的几个附加模块。Three.js 从 r186 起不再发压缩版，所以 `three.module.min.js` 和 `three.core.min.js` 是用 r187 源码、按官方 r185 `utils/build/rollup.config.js` 里的压缩构建步骤（Rollup + `@rollup/plugin-terser`）自己打的。同样的步骤去掉 terser，产出和官方 r187 的 `three.module.js`、`three.core.js` 逐字节相同。

## 分享预览图

`site/og.jpg`（1200x630）是链接预览显示的图；`site/index.html` 里的 Open Graph 和 Twitter 标签指向 `https://tsibec.com/og.jpg`。自己部署时把这些地址改成你的。

## 语言

页面按访客浏览器的语言显示英文或中文。`?lang=en` 或 `?lang=zh` 可以强制，左下角的按钮能切换并记住选择。只想要一种语言的话，在 `site/content.js` 里把 `LANG` 直接设成 `'en'` 或 `'zh'`，不调用 `pickLang()`；再在 `site/main.js` 里删掉切换语言的处理函数和各处 `langBtn.hidden = false`，按钮就一直藏着。

## 声音

音乐和音效都在 `site/sound.js` 里用 Web Audio 现场合成。

## 许可

[MIT](LICENSE)
