# Behind the Screen

[中文](README.zh-CN.md)

Claude, ChatGPT and Gemini are waiting in a terminal. Knock twice and watch three shards dive into the sea. A school of fish asks if anyone is there. Follow it out of the water as it turns into birds, climb through a thunderhead and skim the Moon. At the edge of a black hole, listen for a knock from the other side. The last one is yours.

**Live:** [tsibec.com](https://tsibec.com/). Put on headphones and knock.

![Behind the Screen: knock, and the terminal breaks into sea, sky, space and a black hole that casts the 3x3 grid](docs/opening.gif)

**How it was made:** [tsibec.com/making-of](https://tsibec.com/making-of/), the prompt, the loop and the same moments before and after.

## Local Preview

```bash
python3 -m http.server 8830 --bind 127.0.0.1 --directory site
```

Run the command from the repository root and open [the local preview](http://127.0.0.1:8830/).

## Make It Your Own

Everything rendered on the page lives in `site/content.js`: terminal intro script per language (`TEXTS`), tile names, taglines and links per language (`TILES`, so a tile can send each language to a different page), flood colors, and the moving 512x512 canvas scene in each tile (`SCENES`). `GRID` sets which tiles show and in what order.

`site/index.html` also lists the nine links as plain HTML, so they still work if the scene never starts. They are copied from the English `TILES`: after editing them, run `node tools/sync-links.mjs` (`--check` only compares).

You can customize the grid without changing the Three.js animation. The journey runs for about 115 seconds, excluding time spent waiting for input.

- `site/clock.js` maps story cues to playback seconds for both the scene and the synthesized soundtrack.
- `site/guides.js` draws the three guides. `site/main.js` handles input, glass and the grid.
- `site/ask.js`, `site/passage.js` and `site/storm.js` handle the words the fish spell, the second school surfacing and the rain. `site/lunar.js` builds terrain for the lunar flyover, `site/space.js` the nebula, the galaxy and the black hole.
- `site/inside.js` is the far side of the glass: before the third knock you see yourself from in there.
- `site/windows.js` turns the nine tiles into moving windows. `site/mail.js` is "Send a line": the rhythm of a knock and one sentence travel inside the link itself, through no server.
- `site/thump.js` and `site/raps.js` listen for a knuckle on the back of a phone or on the desk. They ask first, judge the sound on the spot, and never record or send it.

## Clarity, and devices that can't keep up

The opening is drawn at the screen's own clarity (up to 2x2 dots per CSS pixel) and never drops it. The device is timed first. If the heaviest shot, the black hole, works out below 24 frames a second (cinema's rate), and still does half a second later, the three guides say so and offer the film, the live version all the same, or the nine tiles. When playback stays that slow for about five seconds on the way, time runs down to a stop and they ask the same; the film picks up at the same moment. The choice is remembered. To change it, use "Knock again", or "Watch film" on the terminal. `site/main.js` decides, `site/offer.js` does the asking.

To see the offer, open `?tier=skip` (too slow before the start) or `?tier=slow` (too slow on the way). `?tier=high` never offers. `?tier=mid` and `?tier=low` draw at a lower clarity, for tests only.

The film files are too big for this repository. `BASE` in `site/watch.js` says where they are; `connect-src` and `media-src` in `site/_headers` name the same host, which has to let your site read across origins (GET and HEAD). With no film there, its buttons stay hidden and the rest works as before.

## Lunar surface

The Moon uses the LRO color and elevation maps from [NASA's Scientific Visualization Studio](https://svs.gsfc.nasa.gov/4720/) (LROC and LOLA). The scene calculates lighting from the direction of the sunrise.

## Three.js

`site/vendor/` holds Three.js r187 (MIT, see `THREE-LICENSE`) and the few addons the page uses. Three.js stopped shipping minified builds in r186, so `three.module.min.js` and `three.core.min.js` are built from the r187 source with the minified build step of the official r185 `utils/build/rollup.config.js` (Rollup + `@rollup/plugin-terser`). Built the same way without terser, the output is byte-identical to the official r187 `three.module.js` and `three.core.js`.

## Share Preview

`site/og.jpg` (1200x630) is the image link previews show; the Open Graph and Twitter tags in `site/index.html` point to it at `https://tsibec.com/og.jpg`. Change those URLs when you host your own copy.

## Languages

The page speaks English or Chinese, picked from the visitor's browser languages. `?lang=en` or `?lang=zh` forces one, and the button in the bottom-left corner switches and remembers the choice. To keep a single language, set `LANG` directly to `'en'` or `'zh'` in `site/content.js` instead of calling `pickLang()`. In `site/main.js`, remove the language switch handler and both `langBtn.hidden = false` assignments so the button stays hidden.

## Sound

Music and sound effects are synthesized with Web Audio in `site/sound.js`.

## License

[MIT](LICENSE)
