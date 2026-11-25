# Architecture

CloneRoyale's architecture should make changes predictable without introducing more concepts than the game needs.

The priorities, in order, are clear ownership, simple dependencies, testable behavior, and room to grow. This is a set of boundaries for the existing codebase, not a plan to build a general-purpose engine.

## System map

```text
Browser application
  src/main.ts
    src/gameMain.ts
      src/app/          screens, navigation, application composition
      src/battle/       battle input, actions, timing, HUD and coordination
      src/multiplayer/  browser networking client and lobby
      src/replays/      replay library, sharing and browser persistence
      src/audio/        music and sound playback
      src/decks/        deck and card-inspection UI
      src/accounts/     account UI
      src/profile/      guest profile
      src/pwa/          browser installation and offline support

Game definition and simulation
  src/cards/            data definitions for cards and units
  src/game/             game state, rules, simulation, AI and replay mechanics

Presentation
  src/battle/render/    battlefield renderer boundary and HUD overlay
  src/battle/render3d/  Three.js scene, arena, units, projectiles and effects

Server
  server/               HTTP, WebSocket, matchmaking, authoritative match host,
                        account services and replay archive

Headless host
  src/simulationMain.ts simulation runner used without the live game UI
```

## Ownership rules

### Game core — `src/game/` and card definitions — `src/cards/`

Own game rules and data: state, cards, deployment, movement, combat, targeting, collision, projectiles, effects, AI, match phases and replay mechanics.

- Keep this code independent of browser APIs, DOM, Three.js, Web Audio, WebSocket, filesystem and server services.
- Keep gameplay decisions here. Input and presentation may request or display an outcome; they must not calculate the rules themselves.
- Simulation decisions must use the simulation's seeded random state.
- Keep card definitions declarative and limited to gameplay data: cost, deployment, unit stats, targeting, and spell effects. Projectile appearance and spell-preview styling belong in the battle presentation layer, keyed from semantic source identity. Add card-specific logic only when a mechanic genuinely differs from the generic systems.
- Keep replay serialization and playback mechanics here; keep replay browsing, sharing and browser persistence outside the core.

### Hosts and application coordination

The browser application, multiplayer server and headless runner are different hosts of the same game core.

- Hosts own lifecycle, scheduling, external I/O and user/session concerns.
- All hosts advance gameplay through the same `createGame` / `stepGame` implementation and shared simulation step.
- The browser may use a frame accumulator, the server may use its room scheduler, and the headless runner may execute synchronously. Do not force these different scheduling needs through a generic runtime abstraction unless it removes real duplicated behavior.
- Keep composition at application entry points. Pass dependencies explicitly; do not add global service registries or hidden mutable singletons.

### Presentation — `src/battle/render/`, `src/battle/render3d/`, and `src/audio/`

- `BattleArena` owns state-driven tower models. `BattleArenaGround` builds the tiled field, lane paths, river and bridges; `BattleArenaEnvironment` owns the castle perimeter, spectator dressing and landscaping. Keep static arena construction separate from per-frame state synchronization.
- Renderers consume game state and own visual resources, transforms, animation playback and cleanup.
- Keep gameplay damage rules explicit in simulation state and card definitions; do not infer them from projectile visuals. Projectiles retain semantic source identity (unit, spell, or tower), while `src/battle/render3d/projectilePresentation.ts` maps that identity to renderer-specific models and preview colors.
- Derive presentation-only values from simulation facts in the renderer. For example, projectile travel positions are interpolated from start/target coordinates and elapsed simulation time; they are not stored as duplicate game state.
- Presentation may interpret simulation output, but must not decide damage, targeting, movement outcomes, deployment validity or match results.
- Keep Three.js types and objects out of the game core.
- Keep sound playback and asset paths outside the game core.

### Platform features

Browser storage, network transport, account persistence, browser APIs and server I/O belong in their platform-facing feature areas, not in `src/game/`.

## Change conventions

- Prefer one clear owner over duplicated state or competing implementations.
- Prefer small functions and cohesive modules over large classes with unrelated responsibilities.
- Use composition where components have distinct ownership; do not extract classes solely to reduce line counts.
- Add an abstraction only when it removes meaningful duplication, isolates a real variation, or makes ownership and testing clearer.
- Keep interfaces as small as the actual collaboration requires. Avoid generic event buses, plugin systems, dependency-injection frameworks and ECS machinery without a demonstrated need.
- Make behavior changes and structural refactors separately when that makes regressions easier to identify.
- Protect simulation rules with unit tests and host behavior with integration/smoke tests.

## Known boundaries to improve

These are acknowledged seams in the current implementation, not reasons for a broad rewrite:

1. **Presentation interpretation of simulation events.** The core emits typed `GameEvent` facts without sound identifiers or asset paths. `src/audio/gameAudio.ts` translates those facts into audio cues, while `src/audio/soundEffects.ts` owns playback. `src/battle/render3d/unitAnimationState.ts` consumes attack events, derives movement animation from transform changes, and owns transient animation timing; stable idle animation phases are derived from unit IDs. The simulation returns movement outcomes to its event scheduler without persisting renderer-only movement flags. The bounded battle event history also stores typed `GameLogEvent` facts rather than ready-to-display strings; `src/battle/battleEventFeed.ts` turns those facts into HUD text. Keep visual and audio interpretation outside the core.
2. **Battle orchestration.** `BattleController` remains the browser battle coordinator and owns some match lifecycle state. Keep it as an orchestration point; extract only cohesive responsibilities with independent ownership, not forwarding-only manager classes.
3. **Host scheduling.** Browser, server and headless hosts have separate scheduling loops. They already share the game step and fixed simulation interval. Consolidate only shared policy, not host-specific timing.
4. **Boundary enforcement.** `npm run test:architecture` checks that the game core and card definitions import only from their allowed domain roots and do not reference browser, rendering, network or host-runtime globals. Keep this check targeted rather than growing it into a general architecture framework.
5. **Timed simulation events.** Delayed semantic events belong to the deterministic simulation clock and are stored in `GameState`, not inferred from presentation effect age. The small scheduled-event queue is processed by `stepGame`; replay reconstruction therefore reproduces the same event timing.

When in doubt, put gameplay truth in the game core, external effects in the host, and visual/audio interpretation in presentation. Choose the smallest change that makes that ownership clearer.
