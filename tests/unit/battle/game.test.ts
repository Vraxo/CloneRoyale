import assert from "node:assert/strict";
import test from "node:test";
import { STARTER_DECK, cardById } from "../../../src/game/cards.js";
import { playCard } from "../../../src/game/deployment.js";
import { canPlaceCard, snapToArenaTile } from "../../../src/game/placement.js";
import { createGame, stepGame } from "../../../src/game/simulation.js";
import { FIELD_HEIGHT, FIELD_WIDTH } from "../../../src/game/state.js";
import { MATCH_RULES } from "../../../src/game/matchRules.js";
import { formatBattleEvent } from "../../../src/battle/battleEventFeed.js";

function hasGameEvent(game: { simulationEvents: unknown[] }, type: string, details: Record<string, unknown> = {}): boolean {
  return game.simulationEvents.some((value) => {
    if (!value || typeof value !== "object") return false;
    const event = value as Record<string, unknown>;
    return event.type === type && Object.entries(details).every(([key, expected]) => event[key] === expected);
  });
}

test("creates a complete initial arena with two matching sides", () => {
  const game = createGame();

  assert.equal(game.towers.length, 6);
  assert.equal(game.units.length, 0);
  assert.equal(game.time, 0);
  assert.equal(game.phase, "regulation");
  assert.equal(game.gameOver, false);
  assert.deepEqual(game.sides.blue.hand, STARTER_DECK.slice(0, 4));
  assert.deepEqual(game.sides.red.hand, STARTER_DECK.slice(0, 4));
  assert.equal(game.sides.blue.elixir, 5);
  assert.equal(game.sides.red.elixir, 5);
});

test("creates deterministic initial state for a given seed", () => {
  assert.deepEqual(createGame(42), createGame(42));
  assert.notDeepEqual(createGame(42), createGame(43));
});

test("keeps the starter deck at eight unique cards", () => {
  assert.equal(STARTER_DECK.length, 8);
  assert.equal(new Set(STARTER_DECK).size, 8);
  assert.equal(cardById("giant").cost, 5);
});

test("snaps positions to tile centers and clamps them inside the arena", () => {
  assert.deepEqual(snapToArenaTile({ x: 31, y: 61 }), { x: 45, y: 75 });
  assert.deepEqual(snapToArenaTile({ x: -100, y: -100 }), { x: 15, y: 15 });
  assert.deepEqual(snapToArenaTile({ x: 999, y: 999 }), {
    x: FIELD_WIDTH - 15,
    y: FIELD_HEIGHT - 15
  });
});

test("allows ground cards only in the deploying side's available area", () => {
  const game = createGame();
  const giantCard = cardById("giant");
  assert.equal(giantCard.category, "troop");
  if (giantCard.category !== "troop") assert.fail("Giant must be a troop card");
  const giantRadius = giantCard.unit.collision.radius;

  assert.equal(canPlaceCard(game, "blue", "giant", 135, 800), true);
  assert.equal(canPlaceCard(game, "blue", "giant", 135, 160), false);
  assert.equal(canPlaceCard(game, "red", "giant", 135, 160), true);
  assert.equal(canPlaceCard(game, "red", "giant", 135, 800), false);
  assert.ok(giantRadius > 0);
});

test("allows spells on either side of the arena but rejects out-of-bounds targets", () => {
  const game = createGame();
  game.sides.blue.hand.push("fireball");
  game.sides.blue.elixir = 10;

  assert.equal(canPlaceCard(game, "blue", "fireball", 270, 480), true);
  assert.equal(canPlaceCard(game, "blue", "fireball", 11, 480), false);
  assert.equal(canPlaceCard(game, "blue", "fireball", 270, 11), false);
});

test("rejects deployment without enough elixir without mutating the game", () => {
  const game = createGame();
  game.sides.blue.elixir = 4;
  const before = structuredClone(game);

  assert.equal(playCard(game, "blue", "giant", "left"), false);
  assert.deepEqual(game, before);
});

test("deploys a troop, spends elixir, and rotates the hand", () => {
  const game = createGame();

  assert.equal(playCard(game, "blue", "giant", "left"), true);
  assert.equal(game.sides.blue.elixir, 0);
  assert.equal(game.units.length, 1);
  assert.equal(game.units[0].cardId, "giant");
  assert.equal(game.units[0].side, "blue");
  assert.equal(game.sides.blue.cardsPlayed, 1);
  assert.deepEqual(game.sides.blue.hand, [
    "archers",
    "mini-pekka",
    "baby-dragon",
    "skeleton-army"
  ]);
  assert.equal(formatBattleEvent(game.events[0]), "Blue played Giant.");
});

test("deploys archers using their configured paired formation", () => {
  const game = createGame();

  assert.equal(playCard(game, "blue", "archers", "left"), true);
  assert.equal(game.units.length, 2);
  assert.deepEqual(game.units.map((unit) => unit.kind === "troop" ? unit.movement.formationSlot : null), [-1, 1]);
});

test("keeps arrows card data limited to gameplay effects", () => {
  const card = cardById("arrows");
  assert.equal(card.category, "spell");
  if (card.category !== "spell") assert.fail("Arrows must be a spell card");
  assert.equal(card.effect.radius, 132);
  assert.equal(card.effect.projectile?.duration, 0.36);
  assert.equal("preview" in card, false);
});

test("plays fireball with its configured launch sound", () => {
  const game = createGame();
  game.sides.blue.hand.push("fireball");
  game.sides.blue.elixir = 10;

  assert.equal(playCard(game, "blue", "fireball", "left"), true);
  assert.ok(hasGameEvent(game, "spell-cast", { cardId: "fireball" }));
});

test("regenerates elixir and advances the match clock without bot actions", () => {
  const game = createGame();

  stepGame(game, 1, null, true);

  assert.equal(game.time, 1);
  assert.ok(Math.abs(game.sides.blue.elixir - (5 + 1 / 2.8)) < 0.000001);
  assert.ok(Math.abs(game.sides.red.elixir - (5 + 1 / 2.8)) < 0.000001);
  assert.equal(game.sides.blue.cardsPlayed, 0);
  assert.equal(game.sides.red.cardsPlayed, 0);
});

test("transitions from regulation to overtime when crowns are tied", () => {
  const game = createGame();

  stepGame(game, 180, null, true);

  assert.equal(game.phase, "overtime");
  assert.equal(game.gameOver, false);
  assert.deepEqual(game.overtimeStartCrowns, { blue: 0, red: 0 });
  assert.ok(hasGameEvent(game, "match-phase-changed", { phase: "overtime" }));
});

test("ends the game when a king tower is destroyed", () => {
  const game = createGame();
  const redKing = game.towers.find((tower) => tower.side === "red" && tower.kind === "king");
  assert.ok(redKing);
  redKing.hp = 0;

  stepGame(game, 1 / 30, null, true);

  assert.equal(game.gameOver, true);
  assert.equal(game.phase, "finished");
  assert.equal(game.winner, "blue");
});

test("does not advance a game that has already ended", () => {
  const game = createGame();
  game.gameOver = true;
  game.phase = "finished";
  game.winner = "blue";
  const before = structuredClone(game);

  stepGame(game, 10, null, false);

  assert.deepEqual(game, before);
});

test("runs bot decisions deterministically for the same seed", () => {
  const first = createGame(1234);
  const second = createGame(1234);

  stepGame(first, 1, null, false);
  stepGame(second, 1, null, false);

  assert.deepEqual(first, second);
});


test("tiebreaker awards the match to the side whose opponent loses a tower first", () => {
  const game = createGame();
  game.phase = "tiebreaker";

  const bluePrincess = game.towers.find((tower) =>
    tower.side === "blue" && tower.kind === "princess" && tower.lane === "left"
  );
  assert.ok(bluePrincess);
  bluePrincess.hp = 100;

  stepGame(game, 0.1, null, true);

  assert.equal(game.gameOver, true);
  assert.equal(game.phase, "finished");
  assert.equal(game.winner, "red");
});

test("tiebreaker ends in a draw when both sides lose a tower in the same step", () => {
  const game = createGame();
  game.phase = "tiebreaker";

  const bluePrincess = game.towers.find((tower) =>
    tower.side === "blue" && tower.kind === "princess" && tower.lane === "left"
  );
  const redPrincess = game.towers.find((tower) =>
    tower.side === "red" && tower.kind === "princess" && tower.lane === "left"
  );
  assert.ok(bluePrincess);
  assert.ok(redPrincess);
  bluePrincess.hp = 100;
  redPrincess.hp = 100;

  stepGame(game, 0.1, null, true);

  assert.equal(game.gameOver, true);
  assert.equal(game.phase, "finished");
  assert.equal(game.winner, "draw");
  assert.ok(hasGameEvent(game, "match-ended", { winner: "draw" }));
});

test("unlocks only the left deployment pocket after the enemy left tower falls", () => {
  const game = createGame();
  const leftTower = game.towers.find((tower) =>
    tower.side === "red" && tower.kind === "princess" && tower.lane === "left"
  );
  assert.ok(leftTower);
  leftTower.hp = 0;

  assert.equal(canPlaceCard(game, "blue", "giant", 105, 220), true);
  assert.equal(canPlaceCard(game, "blue", "giant", 435, 220), false);
});

test("unlocks only the right deployment pocket after the enemy right tower falls", () => {
  const game = createGame();
  const rightTower = game.towers.find((tower) =>
    tower.side === "red" && tower.kind === "princess" && tower.lane === "right"
  );
  assert.ok(rightTower);
  rightTower.hp = 0;

  assert.equal(canPlaceCard(game, "blue", "giant", 105, 220), false);
  assert.equal(canPlaceCard(game, "blue", "giant", 435, 220), true);
});

test("deploys the full skeleton army in rows with staggered appearance", () => {
  const game = createGame();
  game.sides.blue.hand = ["skeleton-army"];
  game.sides.blue.elixir = 10;

  assert.equal(playCard(game, "blue", "skeleton-army", "left"), true);
  assert.equal(game.units.length, 15);
  assert.equal(game.units[0].transform.x, 61);
  assert.equal(game.units[4].transform.x, 149);
  assert.equal(game.units[5].transform.y, 748);
  assert.equal(game.units[0].deployment.duration, 1);
  assert.ok(Math.abs(game.units[14].deployment.duration - 1.45) < 0.000001);
});

test("rejects non-finite card placement coordinates", () => {
  const game = createGame();
  game.sides.blue.hand.push("fireball");
  game.sides.blue.elixir = 10;

  assert.equal(canPlaceCard(game, "blue", "giant", Number.NaN, 800), false);
  assert.equal(canPlaceCard(game, "blue", "giant", 135, Number.POSITIVE_INFINITY), false);
  assert.equal(canPlaceCard(game, "blue", "fireball", Number.NEGATIVE_INFINITY, 480), false);
});


test("deploys buildings without troop movement state", () => {
  const game = createGame();
  game.sides.blue.hand = ["cannon"];
  game.sides.blue.elixir = 10;

  assert.equal(playCard(game, "blue", "cannon", "right"), true);
  assert.equal(game.units.length, 1);
  assert.equal(game.units[0].kind, "building");
  assert.equal(game.units[0].cardId, "cannon");
  assert.equal("movement" in game.units[0], false);
  assert.equal(game.units[0].transform.x, 435);
  assert.equal(game.units[0].transform.y, 690);
});


test("rejects a card that is not in hand without mutating the game", () => {
  const game = createGame();
  game.sides.blue.hand = ["archers"];
  game.sides.blue.elixir = 10;
  const before = structuredClone(game);

  assert.equal(playCard(game, "blue", "giant", "left"), false);
  assert.deepEqual(game, before);
});


test("ends the game when the blue king tower is destroyed", () => {
  const game = createGame();
  const blueKing = game.towers.find((tower) => tower.side === "blue" && tower.kind === "king");
  assert.ok(blueKing);
  blueKing.hp = 0;

  stepGame(game, 1 / 30, null, true);

  assert.equal(game.gameOver, true);
  assert.equal(game.phase, "finished");
  assert.equal(game.winner, "red");
  assert.ok(hasGameEvent(game, "match-ended", { winner: "red" }));
});


test("deploys a troop at explicitly supplied placement coordinates", () => {
  const game = createGame();

  assert.equal(playCard(game, "blue", "giant", "left", undefined, undefined, { x: 210, y: 640 }), true);

  assert.equal(game.units.length, 1);
  assert.equal(game.units[0].transform.x, 210);
  assert.equal(game.units[0].transform.y, 640);
});


test("normalizes a zero random seed to a nonzero deterministic seed", () => {
  const game = createGame(0);

  assert.equal(game.seed, 1);
  assert.deepEqual(game, createGame(0));
});


test("red troop deployment uses red-side facing and spawn coordinates", () => {
  const game = createGame();
  game.sides.red.hand = ["giant"];
  game.sides.red.elixir = 10;

  assert.equal(playCard(game, "red", "giant", "right"), true);

  assert.equal(game.units[0].transform.x, 435);
  assert.equal(game.units[0].transform.y, 212);
  assert.equal(game.units[0].transform.facing, Math.PI / 2);
});


test("emits a regulation countdown event exactly when its threshold is crossed", () => {
  const game = createGame();
  game.time = 169.8;

  stepGame(game, 0.3, null, true);

  assert.ok(hasGameEvent(game, "countdown-started", { seconds: 10 }));
  assert.equal(hasGameEvent(game, "countdown-started", { seconds: 9 }), false);

  stepGame(game, 0.3, null, true);

  assert.equal(hasGameEvent(game, "countdown-started", { seconds: 10 }), false);
});

test("ends overtime immediately when blue takes the first tower", () => {
  const game = createGame();
  game.phase = "overtime";
  game.overtimeStartCrowns = { blue: 0, red: 0 };

  const redPrincess = game.towers.find((tower) =>
    tower.side === "red" && tower.kind === "princess" && tower.lane === "left"
  );
  assert.ok(redPrincess);
  redPrincess.hp = 0;

  stepGame(game, 1 / 30, null, true);

  assert.equal(game.gameOver, true);
  assert.equal(game.phase, "finished");
  assert.equal(game.winner, "blue");
  assert.ok(game.events.some((event) => formatBattleEvent(event).includes("Blue wins in overtime!")));
});

test("ends overtime immediately when red takes the first tower", () => {
  const game = createGame();
  game.phase = "overtime";
  game.overtimeStartCrowns = { blue: 0, red: 0 };

  const bluePrincess = game.towers.find((tower) =>
    tower.side === "blue" && tower.kind === "princess" && tower.lane === "right"
  );
  assert.ok(bluePrincess);
  bluePrincess.hp = 0;

  stepGame(game, 1 / 30, null, true);

  assert.equal(game.gameOver, true);
  assert.equal(game.phase, "finished");
  assert.equal(game.winner, "red");
  assert.ok(game.events.some((event) => formatBattleEvent(event).includes("Red wins in overtime!")));
});

test("does not end overtime when both sides take a tower in the same step", () => {
  const game = createGame();
  game.phase = "overtime";
  game.overtimeStartCrowns = { blue: 0, red: 0 };

  for (const side of ["blue", "red"] as const) {
    const tower = game.towers.find((candidate) =>
      candidate.side === side && candidate.kind === "princess" && candidate.lane === "left"
    );
    assert.ok(tower);
    tower.hp = 0;
  }

  stepGame(game, 1 / 30, null, true);

  assert.equal(game.gameOver, false);
  assert.equal(game.phase, "overtime");
  assert.equal(game.winner, null);
});

test("continues overtime when no starting crown snapshot is available", () => {
  const game = createGame();
  game.phase = "overtime";
  game.overtimeStartCrowns = null;

  stepGame(game, 1 / 30, null, true);

  assert.equal(game.gameOver, false);
  assert.equal(game.phase, "overtime");
  assert.equal(game.winner, null);
});

test("awards regulation to blue when blue has more crowns", () => {
  const game = createGame();
  game.time = 179.9;

  const redPrincess = game.towers.find((tower) =>
    tower.side === "red" && tower.kind === "princess" && tower.lane === "left"
  );
  assert.ok(redPrincess);
  redPrincess.hp = 0;

  stepGame(game, 0.2, null, true);

  assert.equal(game.gameOver, true);
  assert.equal(game.phase, "finished");
  assert.equal(game.winner, "blue");
  assert.ok(game.events.some((event) => formatBattleEvent(event).includes("Blue wins on crowns!")));
  assert.ok(hasGameEvent(game, "match-ended", { winner: "blue" }));
});

test("awards regulation to red when red has more crowns", () => {
  const game = createGame();
  game.time = 179.9;

  const bluePrincess = game.towers.find((tower) =>
    tower.side === "blue" && tower.kind === "princess" && tower.lane === "right"
  );
  assert.ok(bluePrincess);
  bluePrincess.hp = 0;

  stepGame(game, 0.2, null, true);

  assert.equal(game.gameOver, true);
  assert.equal(game.phase, "finished");
  assert.equal(game.winner, "red");
  assert.ok(game.events.some((event) => formatBattleEvent(event).includes("Red wins on crowns!")));
  assert.ok(hasGameEvent(game, "match-ended", { winner: "red" }));
});

test("transitions to tiebreaker when overtime expires without a tower winner", () => {
  const game = createGame();
  game.phase = "overtime";
  game.time = MATCH_RULES.regulationSeconds + MATCH_RULES.overtimeSeconds - 0.1;
  game.overtimeStartCrowns = { blue: 0, red: 0 };
  stepGame(game, 0.2, null, true);

  assert.equal(game.gameOver, false);
  assert.equal(game.phase, "tiebreaker");
  assert.ok(game.events.some((event) => formatBattleEvent(event).includes("Tiebreaker!")));
});

test("tiebreaker awards the match to blue when red loses a tower first", () => {
  const game = createGame();
  game.phase = "tiebreaker";

  const redPrincess = game.towers.find((tower) =>
    tower.side === "red" && tower.kind === "princess" && tower.lane === "right"
  );
  assert.ok(redPrincess);
  redPrincess.hp = 100;

  stepGame(game, 0.1, null, true);

  assert.equal(game.gameOver, true);
  assert.equal(game.phase, "finished");
  assert.equal(game.winner, "blue");
  assert.ok(game.events.some((event) => formatBattleEvent(event).includes("Blue wins the tiebreaker!")));
});
