# Behind the Screen

[中文](README.zh-CN.md)

Knock on a terminal until it breaks: a Three.js trip through sea, sky, and a black hole that shatters into a 3x3 grid of nine interactive projects.

**Live:** [tsibec.com](https://tsibec.com/). Put on headphones and knock.

![Behind the Screen: knock, and the terminal breaks into sea, sky, space and a black hole that casts the 3x3 grid](docs/opening.gif)

**How it was made:** [tsibec.com/making-of](https://tsibec.com/making-of/), the prompt, the rules and three before/after rounds behind the opening.

## Local Preview

```bash
python3 tools/serve.py
```

Then open the local URL printed by the server.

## Make It Your Own

Everything rendered on the page lives in `site/content.js`: terminal intro script per language (`TEXTS`), tile names, taglines and links per language (`TILES`, so a tile can send each language to a different page), flood colors, and procedural 512x512 canvas posters (`POSTERS`).

`site/index.html` also lists the nine links as plain HTML, so they still work if the scene never starts. They are copied from the English `TILES`: after editing them, run `node tools/sync-links.mjs` (`--check` only compares).

The Three.js scene engine (`site/main.js`, `site/sea*.js`, `site/flock.js`, `site/sky*.js`, `site/space*.js`, `site/sound.js`, `site/rays.js`, `site/style.css`) stays unchanged.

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
