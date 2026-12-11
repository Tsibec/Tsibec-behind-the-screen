# Behind the Screen

Knock on a terminal until it breaks: a Three.js trip through sea, sky, and a black hole that shatters into a 3x3 grid of nine interactive projects.

## Local Preview

```bash
python3 tools/serve.py
```

Then open the local URL printed by the server.

## Make It Your Own

Everything rendered on the page lives in two files:

- `site/content.js`: terminal intro script per language (`TEXTS`), tile names and taglines per language (`TILES`), flood colors, and procedural 512x512 canvas posters (`POSTERS`).
- `site/index.html`: the nine destination links inside `#grid`.

The Three.js scene engine (`site/main.js`, `site/sea*.js`, `site/sky*.js`, `site/space*.js`, `site/sound.js`, `site/rays.js`, `site/style.css`) stays unchanged.

## Languages

The page speaks English or Chinese, picked from the visitor's browser languages. `?lang=en` or `?lang=zh` forces one, and the button in the bottom-left corner switches and remembers the choice. To keep a single language, delete the other from `LANGS`, `TEXTS` and `TILES` in `content.js`.

## Sound

The score is synthesized live with WebAudio in `site/sound.js`. One-shot effects for the knocks and the burst load from `site/sfx/<name>.mp3` when listed in `SFX` in `content.js`; the list is empty here, so there are no audio files.

## License

[MIT](LICENSE)
