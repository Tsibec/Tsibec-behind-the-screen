# Behind the Screen

Knock on a terminal until it breaks: a Three.js trip through sea, sky, and a black hole that shatters into a 3x3 grid of nine interactive projects.

## Local Preview

```bash
python3 tools/serve.py
```

Then open the local URL printed by the server.

## Make It Your Own

Everything rendered on the page lives in two files:

- `site/content.js`: terminal intro script (`TEXT`), tile titles/taglines/flood colors (`SITES`), and procedural 512x512 canvas posters (`POSTERS`).
- `site/index.html`: the nine destination links and accessible labels inside `#grid`.

The Three.js scene engine (`site/main.js`, `site/sea*.js`, `site/sky*.js`, `site/space*.js`, `site/sound.js`, `site/rays.js`, `site/style.css`) stays unchanged.

## License

[MIT](LICENSE)
