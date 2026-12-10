# Project 1000

Phase 1 is a browser game with a Phaser 3 room, original procedural pixel art, and three local save slots.

## Development

Use Node.js 20.19+ or 22.12+.

```sh
npm ci
npm run dev
```

Run `npm run build` to produce a static build in `dist/`.

## Tests

Run `npm test` for run state and storage tests. With the dev server running, run `npm run test:browser` for desktop Chromium and mobile touch emulation. The browser suite uses `/usr/bin/chromium` by default. Set `CHROMIUM_PATH` for another installation or `TEST_URL` for another server.

## Code layout

- `src/run.js` owns the run state, integer currency, and elapsed time calculations.
- `src/storage.js` owns the versioned local save format and independent slots.
- `src/main.js` coordinates the menu, lifecycle, active run, and autosaving.
- `src/room.js`, `src/art.js`, and `src/audio.js` handle the room, displays, button animation, and sound.

Saves belong to the current browser profile and site origin. Clearing site data removes them.

## Cloudflare Pages

Connect this repository to a Pages project and select `main` as the production branch. Use the repository root, the build command `npm run build`, and the build output directory `dist`. Pages installs dependencies from the lockfile and uses Node.js 22 from `.node-version`.

For a manual Pages deployment, run `npm ci` and `npm run build`, then run `npx wrangler pages deploy dist` from the repository root with an authenticated Cloudflare account. The Pages project name in `wrangler.jsonc` is `project-1000`.
