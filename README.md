# THE BUTTON

THE BUTTON is an installable browser game with a Phaser 3 room, original procedural pixel art, and three local save slots.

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
- `src/tickets.js` defines fixed symbol prizes and ticket state. `src/scratch-view.js` renders and records the scratch mask.
- `src/market.js` owns stock simulation and settlement. `src/market-view.js` renders the phone market. `src/title-art.js` draws the title chamber.
- `src/currency.js` defines exact currency conversions. Version 5 saves serialize BigInt microdollars as decimal strings.

Saves belong to the current browser profile and site origin. Clearing site data removes them. Service-worker updates replace the cached application shell independently of save data.

## Scratch-off odds

Each in-game purchase makes one independent draw from 10,000 equally likely outcomes. A winning ticket has one triple and three other symbols. A losing ticket has no triples. The prize comes from the matching symbol's row. Drag across at least 55% of each of the six panels or use Accessible Reveal. Collecting or continuing settles the ticket once and removes it.

| Ticket | Price | Losing | Coin | Clover | Bell | Bolt | Gem | Crown |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Lucky Penny | $0.50 | 28.02% | $0.25 · 35.00% | $0.50 · 23.90% | $1 · 9.00% | $2 · 3.50% | $5 · 0.50% | $10 · 0.08% |
| Cash Grab | $3 | 17.08% | $1 · 35.01% | $3 · 34.83% | $5 · 9.00% | $10 · 3.50% | $25 · 0.50% | $100 · 0.08% |
| Gold Rush | $25 | 26.12% | $10 · 35.00% | $25 · 25.80% | $50 · 9.00% | $100 · 3.50% | $250 · 0.50% | $1,000 · 0.08% |
| High Voltage | $250 | 26.12% | $100 · 35.00% | $250 · 25.80% | $500 · 9.00% | $1,000 · 3.50% | $2,500 · 0.50% | $10,000 · 0.08% |
| Jackpot Fever | $1,000 | 38.42% | $500 · 35.00% | $1,000 · 13.50% | $2,500 · 9.00% | $5,000 · 3.50% | $10,000 · 0.50% | $50,000 · 0.08% |
| Doomsday Millions | $10,000 | 42.42% | $5,000 · 35.00% | $10,000 · 9.50% | $25,000 · 9.00% | $50,000 · 3.50% | $100,000 · 0.50% | $1,000,000 · 0.08% |

All rows sum to 100%. The exact expected prizes are $0.40, $2.40, $20, $200, $800, and $8,000 respectively, for **80% theoretical return** on each ticket. Tests enumerate all 60,000 draws with integer arithmetic and verify the generated symbols against the credited prizes.

Phase 4 migration preserves each paid unfinished ticket's original prize, existing mask, and purchase. Previously paid tickets are queued for play one at a time. They retain the original three symbols in the top row and add compatible symbols below. A migrated winner's result shows that ticket's original reward and matching symbol after scratching, even if the new legend uses a different price-to-prize schedule. Existing completed tickets were already settled and are removed from the collection.

## Fictional Stocks parameters

A position starts at 1.00× and updates every 650 milliseconds of active gameplay. A triangular random shock, a trend resampled every seven ticks, and mild mean reversion steer the price. Each live tick has an independent crash check. The multiplier uses four decimal places, with a five-basis-point downward drift per tick and 0.8% mean reversion toward 1.00×. Prices can also drift to zero. Quotes use integer basis points. Payouts use BigInt microdollars.

| Company | Volatility | Shock bound per tick | Trend amplitude | Crash chance per tick | Simulated crash by 90 ticks |
| --- | --- | ---: | ---: | ---: | ---: |
| Evergreen Energy (EVE) | Low | ±1.15 percentage points | ±0.16 points | 0.13% | 10.82% |
| Titan Industries (TTN) | Medium | ±2.45 percentage points | ±0.30 points | 0.30% | 23.88% |
| Nuclear Industries (NUK) | High | ±4.70 percentage points | ±0.49 points | 0.60% | 41.42% |
| Blackout Technologies (BLK) | Extreme | ±8.20 percentage points | ±0.78 points | 1.10% | 62.38% |

The deterministic simulation uses 5,000 seeds per company. A one-tick exit averaged 99.70%, 99.59%, 99.30%, and 98.84% of the stake. Exiting at the first ±3% move or at 90 ticks averaged 93.36%, 95.53%, 96.85%, and 97.19%. These are balancing checks for those strategies. An immediate 1.00× sale returns exactly the stake.

## Cloudflare Workers

Connect this repository to Workers Builds with `main` as the production branch and the repository root as the build directory. Workers Static Assets serves the Vite output from `dist/`.

| Workers Builds setting | Command |
| --- | --- |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |

To deploy locally from an authenticated Cloudflare account, run `npm ci`, `npm run build`, and `npx wrangler deploy`. To validate the deployment without publishing, run `npx wrangler deploy --dry-run` after building.
