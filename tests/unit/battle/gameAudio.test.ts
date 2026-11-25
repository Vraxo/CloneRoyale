import assert from "node:assert/strict";
import test from "node:test";
import { audioEventsForGameEvent } from "../../../src/audio/gameAudio.js";
import type { GameEvent } from "../../../src/game/types/index.js";

test("unit gameplay events resolve to presentation-owned sound cues", () => {
  const cases: [GameEvent, string[]][] = [
    [{ type: "unit-deployed", unitId: 1, unitType: "knight", side: "blue" }, ["knight-deploy"]],
    [{ type: "unit-attacked", unitId: 1, unitType: "valkyrie", side: "red" }, ["valkyrie-attack"]],
    [{ type: "unit-attack-impact", unitId: 1, unitType: "giant", side: "blue" }, ["giant-hit"]],
    [{ type: "unit-died", unitId: 1, unitType: "archer", side: "red" }, ["archer-death"]],
    [{ type: "unit-stepped", unitId: 1, unitType: "baby-dragon", side: "blue" }, ["baby-dragon-wing"]]
  ];

  for (const [event, expected] of cases) {
    assert.deepEqual(audioEventsForGameEvent(event), expected);
  }
});

test("spell events resolve without storing audio metadata in card definitions", () => {
  assert.deepEqual(audioEventsForGameEvent({ type: "spell-cast", cardId: "fireball", side: "blue" }), ["fireball-launch"]);
  assert.deepEqual(audioEventsForGameEvent({ type: "spell-cast", cardId: "zap", side: "red" }), ["zap-cast"]);
  assert.deepEqual(audioEventsForGameEvent({ type: "spell-resolved", spell: "zap", side: "blue" }), ["zap-impact"]);
  assert.deepEqual(audioEventsForGameEvent({ type: "spell-cast", cardId: "arrows", side: "blue" }), []);
});

test("projectile and tower events resolve to their corresponding cues", () => {
  assert.deepEqual(audioEventsForGameEvent({ type: "projectile-exploded", projectileStyle: "fireball", side: "blue" }), ["fireball-explosion"]);
  assert.deepEqual(audioEventsForGameEvent({ type: "projectile-exploded", projectileStyle: "arrows", side: "blue" }), ["arrows-impact"]);
  assert.deepEqual(audioEventsForGameEvent({ type: "projectile-hit", targetKind: "tower", side: "red" }), ["tower-hit"]);
  assert.deepEqual(audioEventsForGameEvent({ type: "tower-attacked", towerId: 1, towerKind: "king", side: "blue" }), ["king-tower-attack"]);
  assert.deepEqual(audioEventsForGameEvent({ type: "tower-destroyed", towerId: 2, towerKind: "princess", side: "red" }), ["tower-destroyed", "crown-earned"]);
});

test("match events resolve to countdown, phase, elixir and result cues", () => {
  assert.deepEqual(audioEventsForGameEvent({ type: "countdown-started", seconds: 10 }), ["countdown-10"]);
  assert.deepEqual(audioEventsForGameEvent({ type: "elixir-boost-started", multiplier: 3 }), ["triple-elixir"]);
  assert.deepEqual(audioEventsForGameEvent({ type: "match-phase-changed", phase: "overtime" }), ["overtime-start"]);
  assert.deepEqual(audioEventsForGameEvent({ type: "match-ended", winner: "blue" }), ["match-victory"]);
  assert.deepEqual(audioEventsForGameEvent({ type: "match-ended", winner: "draw" }), ["match-draw"]);
});
