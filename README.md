# GTA Dash

**Geometry Timed Acceleration** is a free 3D rhythm racer. Slip past patrol cars, jump spike strips and follow the gem line through five synthwave highways.

[**Play now**](https://sirwonka.github.io/gta-dash/play.html) · [Showcase](https://sirwonka.github.io/gta-dash/) · [Six-second gameplay clip](https://sirwonka.github.io/gta-dash/preview.mp4) · [Offline edition](https://github.com/sirwonka/gta-dash/releases/latest)

[![Red Interceptor on a neon waterfront highway](gta-dash.jpg)](https://sirwonka.github.io/gta-dash/play.html)

## Pick a route

| Route | Tempo | Difficulty |
| --- | ---: | --- |
| [Neon Night Tour](https://sirwonka.github.io/gta-dash/play.html?route=1) | 130 BPM | Rookie |
| [Ocean Drive Heat](https://sirwonka.github.io/gta-dash/play.html?route=2) | 140 BPM | Street |
| [Miami Suburbs](https://sirwonka.github.io/gta-dash/play.html?route=3) | 145 BPM | Pro |
| [Miami Streets](https://sirwonka.github.io/gta-dash/play.html?route=4) | 150 BPM | Expert |
| [Starry Nights](https://sirwonka.github.io/gta-dash/play.html?route=5) | 160 BPM | Elite |

The car accelerates automatically. Steer with **A / D** or **← / →**. Press **Space** to jump, **Esc** to pause and **M** to mute. On touchscreens, use the arrows and tap the road to jump.

Every eight consecutive gems increases the multiplier up to 5×. Each remaining armor segment adds 500 points. Practice lets you retry from checkpoints without affecting your best score. All eight paints are available immediately.

## Run locally

Use Node.js 24 and a WebGL 2 browser.

```sh
npm ci
npm start
```

Open the [showcase](http://127.0.0.1:4173/gta-dash/) or the [game](http://127.0.0.1:4173/gta-dash/play.html). Restart the server after changing source files. For a single offline file, run `npm run standalone` and open `.preview/GTA-Dash.html`. Scores and preferences stay in browser storage and may differ across origins.

## Local checks

With the local server running, use a second terminal. The browser check needs uv and Chrome.

```sh
npm test
npm run build
uv run --with playwright python check_browser.py
```

The Node tests replay every chart at three simulated display rates. The Chrome check plays the trailer, opens a route, completes a run, checks stored records and retries, and exercises touch controls. Set `DASH_BASE_URL` to check a deployed site.

## Inside the game

Three.js renders a procedural car, instanced hazards, a curved road shader and a layered skyline. The 240 Hz simulation drives the chase camera and music timing. The site bundles the tracks, sounds, fonts and renderer locally. See the [source map](AGENTS.md) and [release history](https://github.com/sirwonka/gta-dash/releases).

## Releases

Test changes locally before publishing. The [workflow](.github/workflows/pages.yml) checks pull requests and main. A new `vX.Y.Z` tag matching the package version deploys only `dist/` to Pages. The standalone HTML is a separate release download. The browser distribution includes the Three.js and font license notices.
