# Development

Node.js 22.22+ and npm. Run from the repository root.

```sh
npm ci
npm run dev
```

Wrangler serves the Astro build at `http://localhost:8787` and stores local state in `.wrangler/`. Restart after frontend edits. Use separate browser profiles to test multiple seats.

For the [design library](packages/design-library/SETUP.md) showcase, run `npm run dev:design-library`.

## Checks

```sh
npm run check
npm test
npm run build

# Requires a running Wrangler instance
npm run test:local
npx playwright install chromium  # once
npm run test:browser
```

Both integration suites accept `POKER_URL`. Set `POKER_SCREENSHOTS` to override the browser screenshot directory.

## Room state

Each room has one SQLite-backed Durable Object. [The Worker](worker/index.ts) maps session cookies to seats and persists changes before broadcasting WebSocket snapshots.

- [Room logic](worker/state.ts) enforces host permissions and omits other players’ cards until reveal.
- [The client](src/scripts/room.ts) confirms votes from snapshots and never replays commands after reconnecting.
- Rooms allow 8 seats and 64 sockets. After 24 hours of inactivity, only an expiry marker remains. It expires after 7 days.

## Deploy

```sh
npx wrangler whoami
npm run deploy
```

The deploy script rebuilds and publishes the Worker and `dist/`.
