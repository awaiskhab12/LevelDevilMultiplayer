# FableDevil

A clean little browser rage-platformer — minimalist look, perfectly planned traps, dark/light themes, and obvious ragebait. **FableDevil** is the prettier, meaner sequel to the classic "is the floor lying to me?" formula.

![Play in browser](https://img.shields.io/badge/play-in%20browser-ffb24d)
![License](https://img.shields.io/badge/license-MIT-blue)

## Play

Open `index.html` in a browser, or serve the folder locally:

```bash
npx serve .
# or
python -m http.server 8080
```

Then open `http://localhost:8080`.

## Controls

| Key | Action |
|-----|--------|
| ← → / A D | Move |
| ↑ / W / Space | Jump |
| R | Restart level |
| M | Mute |
| T | Toggle dark/light theme |
| F | Toggle fullscreen |

On mobile the game goes fullscreen with floating, translucent touch controls: move arrows on the left, jump + restart on the right. Theme, sound, and fullscreen toggles live in the top-right corner.

## Features

- **30 handcrafted levels** with a smooth difficulty curve and a fresh mechanic introduced every few stages
- **13 trap types:** collapsing floors, pop spikes, falling blocks, crushers, crumbling platforms, homing floor gaps, fake doors, inverted controls, plus newer concepts — **moving platforms, conveyor belts, springs, spinning saws, telegraphed lasers, teleporters, buttons + gates, blinking platforms, pendulums, and turrets**
- **Dark & light themes** with a one-tap toggle (remembers your choice, respects system preference)
- **Mobile-first fullscreen** layout that scales to any screen with safe-area-aware floating controls
- Clean, juicy presentation: easing, screen shake, particles, blood stains, a circular scene-wipe transition, and a non-purple amber palette
- Procedural Web Audio sound effects
- Death counter + level unlock progress (saved in `localStorage`)

## Tech

Pure HTML, CSS, and JavaScript on a 2D `<canvas>` — no build step, no framework. The only dependency is `@vercel/analytics`, loaded over an import map. Theming is a single runtime palette object on the canvas side plus CSS `data-theme` variables for the DOM.

## License

MIT — see [LICENSE](LICENSE).

This is a fan recreation for learning and fun. Not affiliated with any original game.

## Multiplayer edition

Requires Node.js 22 or later. No external npm packages, database, or paid networking SDK are required. Original single-player mode and 30 levels are retained. Original Vercel analytics is no longer loaded.

### Run locally

1. Extract the ZIP.
2. Open a terminal in the folder containing `package.json`.
3. Run `npm start`.
4. Open http://localhost:3000 in two browser tabs. Choose Multiplayer, create a room in the first tab, join using its six-digit code in the second tab, and start as host.
5. Run `npm test` for the automated two-client server integration test.

Do not open index.html directly for multiplayer; it needs the HTTP server.

### Deploy to Render

1. Create a GitHub repository. Upload the contents of this folder (not the ZIP itself). `package.json`, `server.js`, `index.html`, and `render.yaml` must be at the repository root.
2. Sign in at https://dashboard.render.com/ with GitHub. Choose New > Web Service and connect the repository. Grant repository access if necessary.
3. Select the main branch, Node runtime, and Free instance if offered. Leave Root Directory blank if the files are at the repository root. Build Command: `npm ci`. Start Command: `npm start`. Health Check Path: `/health`.
4. Deploy. Copy the public HTTPS URL displayed by Render and share it with friends. No installation is required on player devices.

Alternatively, use Render's Blueprint workflow with the included render.yaml. Free hosting is subject to Render's current availability, sleep and usage limits.

### Design and limitations

- 2–8 players, independent local traps, non-colliding remote ghosts, 3-second countdown, first finish wins one point, 3-second result display, automatic next level, final standings and replay.
- Dependency-free Node.js HTTP server with Server-Sent Events (SSE) and JSON POST requests instead of Socket.IO. Positions are sent/broadcast up to 20 times per second, subject to connection speed. Hosting must support persistent SSE streams. Use one server instance because rooms are stored in memory.
- Server validates membership, phase, round, host, payload bounds and one winner per round. Physics and finish detection remain client-side; a modified client can cheat. This is not ranked competitive multiplayer. The first valid finish request received by the server wins; latency can affect close races.
- On brief connection loss, the player can remain in the room for eight seconds and wait for the next round. If the session expires, leave and join/create again. Host ownership transfers after departure. If fewer than two players remain during a race, the survivor returns to the lobby.
- Server restart clears all rooms. No persistent accounts or scores.
- Automated two-client server test passed for lobby, host-only start, movement broadcast, single winner, scoring, next level, host transfer and room cleanup. JavaScript syntax checked. Browser end-to-end test could not run in the build environment because Chromium blocked localhost navigation. Test desktop/mobile gameplay and Render deployment before sharing publicly.
