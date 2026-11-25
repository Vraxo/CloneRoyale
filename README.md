# Clone Royale

A browser-based, Clash Royale-inspired real-time strategy game. It combines a deterministic TypeScript battle simulation with a Three.js battlefield, card-based deployment, solo battles, online multiplayer, and replay support.

## Features

- **3D battlefield:** Three.js rendering with a near-top-down camera, procedural troop and building models, animated units, projectiles, spell effects, and arena surroundings.
- **Card battles:** An eight-card deck, elixir generation, hand cycling, troop and building deployment, spells, towers, targeting, and match phases.
- **Solo play:** Battle against the game's AI using the same card-play interface as human players.
- **Online multiplayer:** Public matchmaking, private rooms with invite codes, reconnect/resume support, emotes, and rematches.
- **Replays:** Record completed battles, play them back with synchronized music, seek through a match, and share online match replays.
- **Deck collection:** Build and edit a deck, inspect card stats, and rotate 3D models for supported troops and buildings.
- **Accounts:** Optional registration and login; guest play remains available.
- **Audio:** Battle music and locally bundled sound effects, with in-game volume and playback controls.
- **Responsive interface:** Browser UI designed for desktop and portrait mobile screens.
- **Offline support:** A generated service worker supports the app's offline experience.

## Requirements

- Node.js 20.19 or newer (includes npm).
- Tailscale, only if you want to expose a locally hosted game through the included Windows launcher.

## Run locally

Install dependencies and start the Vite development server:

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. The development server binds to all interfaces, so another device on the same network can connect using the host machine's LAN address and the displayed port.

## Build and run the production server

Build the client and server bundles:

```sh
npm run build
npm start
```

The Node server serves the built client and hosts the authoritative multiplayer services. The production server entry point is `dist-server/index.js`.

## Host a public game from Windows

The **Start Clone Royale.cmd** launcher is the recommended way to host from Windows. It installs dependencies when needed, builds the project, starts the server, and uses Tailscale Funnel to expose it publicly.

To use it:

1. Install and sign in to Tailscale.
2. Enable Tailscale Funnel for your tailnet.
3. Run `Start Clone Royale.cmd`.
4. Keep Tailscale and the server window running while people are playing.

The launcher prints the local and public addresses. Players joining through the public address do not need to install Tailscale. This setup hosts the game on your own PC; it is not a managed hosting service. Your PC must remain powered on and connected for the server to stay available.

## Verification

Run the checks used during development:

```sh
npm run test:architecture
npm run typecheck
npm run test:unit:coverage
npm run test:multiplayer
npm run test:server-services
npm run test:accounts
npm run test:auth-api
npm run test:replay
npm run test:replay-archive
npm run test:offline
```

The full production build is also a useful verification step:

```sh
npm run build
```

## Online multiplayer

The application runs as a single Node service that serves the client and hosts the authoritative WebSocket match server.

- **Find match** joins the public matchmaking queue.
- **Create private room** creates a room with an invite code that can be shared with another player.
- Players can join as guests; an account is not required to play.
- Reconnection support allows a disconnected player to resume an available match.
- Completed online matches can be archived and made available through the Replay Library.

For a local multiplayer test, start the server and open the game in two browser sessions.

## Accounts and authentication

Accounts are optional. The server exposes these authentication endpoints:

| Method | Endpoint | Purpose |
|---|---|---|
| `POST` | `/api/auth/register` | Create an account |
| `POST` | `/api/auth/login` | Sign in |
| `GET` | `/api/auth/me` | Read the current session |
| `POST` | `/api/auth/logout` | Revoke the current session |

Registration and login accept JSON containing `username` and `password`. Successful authentication uses an HttpOnly session cookie. Passwords are stored as salted scrypt hashes; session tokens are random and only their SHA-256 hashes are persisted. Sessions expire after 30 days, and authentication attempts are rate-limited.

By default, account data is stored on the host PC at `data/accounts/accounts.json`. Set `CLONEROYALE_ACCOUNT_FILE` before starting the server to use another path. The account file is excluded from Git and should be backed up securely: it contains password hashes and active session hashes.

## Replay storage

Completed online matches are archived on the host PC under `data/replays/` by default. The archive survives server restarts and rebuilds, but it is not automatically backed up or synchronized to another device.

Set `CLONEROYALE_REPLAY_DIR` before starting the server to change the archive directory. Back up that directory if you want to preserve or migrate archived matches.

## Architecture

The game is organized around a strict separation between simulation, rendering, and application flow. The rules governing those boundaries are documented in [ARCHITECTURE.md](ARCHITECTURE.md).

### Client

- `src/game/`: deterministic game rules, state types, cards, AI decisions, formations, match history, and replay logic.
- `src/battle/`: battle input, actions, simulation timing, HUD, online battle coordination, and rendering.
- `src/battle/render3d/`: Three.js scene, arena, troop construction and rendering, projectile rendering, and visual effects.
- `src/decks/`: deck editing, card information, and the interactive 3D model viewer.
- `src/multiplayer/`: online client, lobby, session, and reconnect handling.
- `src/replays/`: replay library and playback UI.
- `src/accounts/`: account UI and session integration.
- `src/audio/`: battle music and sound effects.
- `src/pwa/`: offline and service-worker integration.
- `src/main.ts`: application entry point.

### Server

- `server/index.ts`: production server entry point.
- `server/`: HTTP and WebSocket services, matchmaking, room and session lifecycle, authoritative match simulation, accounts, and replay archiving.
- `src/simulationMain.ts` and `src/gameMain.ts`: dedicated simulation and game bundles used by the project.

The simulation must remain independent of rendering and browser UI. Rendering displays game state; it must not decide whether attacks hit, how much damage is dealt, or other gameplay outcomes.

## Project status

Clone Royale is an actively developed prototype. Its card roster, game balance, visuals, and online experience are still evolving.
