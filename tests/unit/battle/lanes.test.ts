import assert from "node:assert/strict";
import test from "node:test";
import { ReplayPlayer, type BattleReplay } from "../../../src/game/replay.js";
import { STARTER_DECK } from "../../../src/game/cards.js";
import { LANE_X, laneForPoint } from "../../../src/game/state.js";

function deployedKnightLane(version: 1 | 2, x: number): string | undefined {
  const replay: BattleReplay = {
    version,
    id: `lane-test-${version}-${x}`,
    createdAt: 0,
    seed: 321,
    deck: ["knight", ...STARTER_DECK.filter((cardId) => cardId !== "knight")],
    durationTicks: 1,
    winner: null,
    actions: [{ tick: 0, side: "blue", cardId: "knight", x, y: 748 }]
  };
  const state = new ReplayPlayer(replay).step();
  return state.units.find((unit) => unit.cardId === "knight")?.lane;
}

test("deployments split into lanes at the bridge midline", () => {
  assert.equal(laneForPoint(LANE_X.left), "left");
  assert.equal(laneForPoint(269), "left");
  assert.equal(laneForPoint(270), "right");
  assert.equal(laneForPoint(LANE_X.right), "right");
});

test("a troop placed on the right half of its side joins the right lane", () => {
  assert.equal(deployedKnightLane(2, 300), "right");
});

test("version 1 replays keep the legacy lane split they were recorded with", () => {
  assert.equal(deployedKnightLane(1, 300), "left");
  assert.equal(deployedKnightLane(1, 400), "right");
});
