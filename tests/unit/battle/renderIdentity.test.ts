import assert from "node:assert/strict";
import test from "node:test";
import { effectRenderIdentity, projectileRenderIdentity, unitRenderIdentity } from "../../../src/battle/render3d/renderIdentity.js";

test("unit render identity changes when model type or team changes", () => {
  const knight = { kind: "troop", type: "knight", side: "blue" } as const;
  assert.equal(unitRenderIdentity(knight), "troop:knight:blue");
  assert.notEqual(unitRenderIdentity(knight), unitRenderIdentity({ ...knight, type: "giant" }));
  assert.notEqual(unitRenderIdentity(knight), unitRenderIdentity({ ...knight, side: "red" }));
});

test("projectile render identity changes when semantic source or team changes", () => {
  const archer = { source: { kind: "unit", unitType: "archer" }, side: "blue" } as const;
  assert.equal(projectileRenderIdentity(archer), "archer:blue");
  assert.notEqual(projectileRenderIdentity(archer), projectileRenderIdentity({
    ...archer,
    source: { kind: "spell", cardId: "fireball" }
  }));
  assert.notEqual(projectileRenderIdentity(archer), projectileRenderIdentity({ ...archer, side: "red" }));
});

test("effect render identity includes style, team, and geometry radius", () => {
  const zap = { style: "zap", side: "blue", radius: 100 } as const;
  assert.equal(effectRenderIdentity(zap), "zap:blue:100");
  assert.notEqual(effectRenderIdentity(zap), effectRenderIdentity({ ...zap, style: "fireball" }));
  assert.notEqual(effectRenderIdentity(zap), effectRenderIdentity({ ...zap, side: "red" }));
  assert.notEqual(effectRenderIdentity(zap), effectRenderIdentity({ ...zap, radius: 120 }));
});
