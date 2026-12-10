# Project 1000

Project 1000 is an installable browser game with a Phaser 3 room, original procedural pixel art, and three local save slots.

## Development

Use Node.js 20.19+ or 22.12+.

```sh
npm ci
npm run dev
```

Run `npm run build` to produce a static build in `dist/`.

## Tests

Run `npm test` for run state and storage tests. With the dev server running, run `npm run test:browser` for desktop Chromium and mobile touch emulation. The browser suite uses `/usr/bin/chromium` by default. Set `CHROMIUM_PATH` for another installation or `TEST_URL` for another server.

To check service-worker installation, offline loading, and update behavior, build the application, start `node test/preview.js` in one terminal, and run `TEST_URL=http://127.0.0.1:3001/ TEST_UPDATE=1 node test/pwa.js` in another. Restart the preview server before repeating the update test.

## Code layout

- `src/run.js` owns the run state, microdollar accounting, fractional income carry, and elapsed time calculations.
- `src/storage.js` owns the versioned local save format, migration, and independent slots.
- `src/shop.js` defines the 24-upgrade catalog, paid delivery queue, and installation. `src/business.js` defines business levels, costs, income, without changing the business economy.
- `src/phone.js` renders the phone and its app registry. `src/sprites.js` draws the original app, product, parcel, and business sprites. `src/packet-view.js` renders the purchased document.
- `src/main.js` coordinates the menu, lifecycle, active run, and autosaving.
- `src/room.js`, `src/art.js`, `src/city.js`, and `src/machine.js` render the chamber, 60-second natural day cycle, and modular press.
- `src/tickets.js` defines fixed odds and ticket state. `src/scratch-view.js` renders and records the scratch mask.
- `src/currency.js` defines exact currency conversions. Version 4 saves serialize BigInt microdollars as decimal strings.

Saves belong to the current browser profile and site origin. Clearing site data removes them. Service-worker updates replace the cached application shell independently of save data.

## Scratch-off odds

Tickets use in-game currency. Each purchase independently selects one of 10,000 equally likely outcomes. Matching three symbols awards the predetermined prize. A losing ticket has at least one different symbol. The odds are fixed and do not depend on the player or run.

| Ticket | Price | No prize | Break even | 2× price | 5× price | Top prize and odds |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Lucky Penny | $0.50 | 37.65% | 51.00% | 10.00% | 1.20% | $10 · 0.15% |
| Cash Grab | $3.00 | 38.68% | 50.00% | 10.00% | 1.20% | $100 · 0.12% |
| Gold Rush | $25.00 | 38.70% | 50.00% | 10.00% | 1.20% | $1,000 · 0.10% |
| High Voltage | $250.00 | 38.70% | 50.00% | 10.00% | 1.20% | $10,000 · 0.10% |
| Jackpot Fever | $1,000.00 | 38.72% | 50.00% | 10.00% | 1.20% | $50,000 · 0.08% |
| Doomsday Millions | $10,000.00 | 38.76% | 50.00% | 10.00% | 1.20% | $1,000,000 · 0.04% |

For each row, the sum of the five prizes multiplied by their probabilities is exactly 80% of the purchase price. The tests enumerate all 60,000 outcomes and verify the return with integer arithmetic. The player must uncover at least 55% of each panel to settle a ticket.

## Cloudflare Workers

Connect this repository to Workers Builds with `main` as the production branch and the repository root as the build directory. Workers Static Assets serves the Vite output from `dist/`.

| Workers Builds setting | Command |
| --- | --- |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |

To deploy locally from an authenticated Cloudflare account, run `npm ci`, `npm run build`, and `npx wrangler deploy`. To validate the deployment without publishing, run `npx wrangler deploy --dry-run` after building.
