import assert from "node:assert/strict";
import test from "node:test";
import { projectileVisualStyle, spellPreviewColor } from "../../../src/battle/render3d/projectilePresentation.js";

test("projectile visuals are derived from semantic source identity", () => {
  assert.equal(projectileVisualStyle({ kind: "unit", unitType: "archer" }), "arrow");
  assert.equal(projectileVisualStyle({ kind: "unit", unitType: "baby-dragon" }), "fire");
  assert.equal(projectileVisualStyle({ kind: "unit", unitType: "cannon" }), "cannon");
  assert.equal(projectileVisualStyle({ kind: "spell", cardId: "fireball" }), "fireball");
  assert.equal(projectileVisualStyle({ kind: "spell", cardId: "arrows" }), "arrows");
  assert.equal(projectileVisualStyle({ kind: "tower", towerKind: "king" }), "arrow");
});

test("spell targeting previews use presentation-owned colors", () => {
  assert.equal(spellPreviewColor("arrows"), "#e5c47f");
  assert.equal(spellPreviewColor("fireball"), "#ff8b3d");
  assert.equal(spellPreviewColor("zap"), "#ff8b3d");
});
