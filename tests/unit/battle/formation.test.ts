import assert from "node:assert/strict";
import test from "node:test";
import { getFormationOffsets } from "../../../src/game/formation.js";
import { playCard } from "../../../src/game/deployment.js";
import { createGame } from "../../../src/game/simulation.js";

test("group formations keep every troop outside its neighbors' collision radius", () => {
  const radius = 10;
  const offsets = getFormationOffsets(15, radius);

  assert.equal(offsets.length, 15);
  for (let first = 0; first < offsets.length; first += 1) {
    for (let second = first + 1; second < offsets.length; second += 1) {
      const distance = Math.hypot(
        offsets[first].x - offsets[second].x,
        offsets[first].y - offsets[second].y
      );
      assert.ok(distance >= radius * 2 + 8);
    }
  }
});

test("deployed group troops use the exact formation shown by the preview", () => {
  const game = createGame();
  game.sides.blue.hand = ["skeleton-army"];
  game.sides.blue.elixir = 10;
  const center = { x: 270, y: 740 };
  const expected = getFormationOffsets(15, 10, -1);

  assert.equal(playCard(game, "blue", "skeleton-army", "left", undefined, undefined, center), true);
  assert.equal(game.units.length, 15);

  for (let index = 0; index < game.units.length; index += 1) {
    assert.equal(game.units[index].transform.x, center.x + expected[index].x);
    assert.equal(game.units[index].transform.y, center.y + expected[index].y);
  }
});
