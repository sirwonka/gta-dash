# GTA Dash | project map

This is the complete browser game and GitHub Pages repository. Start with `git status -sb`, then open only the files for the current change. Respect existing edits.

| Change | Start here |
| --- | --- |
| Routes, scoring, heat or collision | `src/race.js` and `test/race.test.js` |
| Input, menus, practice, records | `src/main.js`, `index.html`, `src/style.css` |
| Camera and world | `src/world.js`, then `src/car.js`, `src/highway.js` or `src/sky.js` |
| Playback | `src/audio.js` and `assets/audio/` |
| Landing page, trailer, social metadata | `showcase/`, then `build.mjs` for generated route links, logo and version |
| Deployment | `package.json`, `build.mjs`, `.github/workflows/pages.yml` |

## Patch loop

1. Work on a short topic branch from current `main`. Check for concurrent changes before editing. Running code and tests take precedence over historical notes.
2. Keep simulation at 240 Hz, movement independent of frame rate and audio, and the save key backward compatible. Keep all five routes playable for free. Preserve relative links under `/gta-dash/`.
3. Use the [local checks](README.md#local-checks) before proposing a patch. Verify affected routes and the narrow touch layout. Keep generated output, credentials and unrelated files out of commits.
4. Share the local result for playtesting. Push only when authorized. Pull requests and main pushes run checks. A matching version tag publishes the site. Never move a published tag.

`index.html` is the game source. The build serves it as `play.html` and turns `showcase/index.html` into the site root. Edit the sources and rebuild. Preserve `.gdignore` for checkouts inside Godot projects.
