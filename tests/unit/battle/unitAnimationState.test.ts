import assert from "node:assert/strict";
import test from "node:test";
import { UnitAnimationState } from "../../../src/battle/render3d/unitAnimationState.js";

test("starts and advances attack animation from semantic attack events", () => {
  const animation = new UnitAnimationState();
  animation.consume([
    { type: "unit-attacked", unitId: 12, unitType: "knight", side: "blue" }
  ], 4);

  assert.equal(animation.attackRemaining(12, 4), 0.32);
  assert.ok(Math.abs(animation.attackRemaining(12, 4.16) - 0.16) < 0.000001);
  assert.equal(animation.attackRemaining(12, 4.32), 0);
});

test("refreshes an attack animation when another attack event arrives", () => {
  const animation = new UnitAnimationState();
  const event = { type: "unit-attacked", unitId: 3, unitType: "valkyrie", side: "red" } as const;
  animation.consume([event], 2);
  animation.consume([event], 2.2);

  assert.ok(Math.abs(animation.attackRemaining(3, 2.2) - 0.32) < 0.000001);
});

test("uses stable renderer-owned animation offsets", () => {
  const animation = new UnitAnimationState();
  const offset = animation.animationOffset(42);

  assert.equal(animation.animationOffset(42), offset);
  assert.ok(offset >= 0 && offset < Math.PI * 2);
  assert.notEqual(animation.animationOffset(43), offset);
});

test("drops attack state when a unit disappears or its animation expires", () => {
  const animation = new UnitAnimationState();
  animation.consume([
    { type: "unit-attacked", unitId: 1, unitType: "giant", side: "blue" },
    { type: "unit-attacked", unitId: 2, unitType: "archer", side: "red" }
  ], 1);

  animation.sync([{ id: 1, transform: { x: 0, y: 0 } }], 1.1);
  assert.ok(animation.attackRemaining(1, 1.1) > 0);
  assert.equal(animation.attackRemaining(2, 1.1), 0);

  animation.sync([], 1.5);
  assert.equal(animation.attackRemaining(1, 1.5), 0);
});

test("reset clears transient animation state for replay seeking and match changes", () => {
  const animation = new UnitAnimationState();
  animation.consume([
    { type: "unit-attacked", unitId: 9, unitType: "mini-pekka", side: "blue" }
  ], 1);

  animation.reset();

  assert.equal(animation.attackRemaining(9, 1), 0);
});


test("derives movement animation from position changes and lets it settle", () => {
  const animation = new UnitAnimationState();
  const unit = { id: 20, transform: { x: 10, y: 10 } };

  animation.sync([unit], 1);
  assert.equal(animation.isMoving(unit, 1), false);

  unit.transform.x += 2;
  animation.sync([unit], 1.04);
  assert.equal(animation.isMoving(unit, 1.04), true);
  assert.equal(animation.isMoving(unit, 1.15), true);
  assert.equal(animation.isMoving(unit, 1.17), false);
});

test("clears movement samples when units disappear or animation state resets", () => {
  const animation = new UnitAnimationState();
  const unit = { id: 21, transform: { x: 10, y: 10 } };
  animation.sync([unit], 1);
  unit.transform.y += 2;
  animation.sync([unit], 1.03);
  assert.equal(animation.isMoving(unit, 1.03), true);

  animation.sync([], 1.04);
  animation.sync([unit], 1.05);
  assert.equal(animation.isMoving(unit, 1.05), false);

  unit.transform.y += 2;
  animation.sync([unit], 1.06);
  assert.equal(animation.isMoving(unit, 1.06), true);
  animation.reset();
  animation.sync([unit], 1.07);
  assert.equal(animation.isMoving(unit, 1.07), false);
});
