import type { GameState, Side } from "./types";
import { spawnEffect } from "./effects";
import { applyAreaDamage } from "./areaDamage";

export function resolveZap(
  state: GameState,
  side: Side,
  x: number,
  y: number,
  damage: number,
  radius: number,
  stunDuration: number,
  towerDamageMultiplier: number
): void {
  applyAreaDamage(state, {
    side,
    x,
    y,
    radius,
    unitDamage: damage,
    towerDamage: Math.round(damage * towerDamageMultiplier),
    stunDuration
  });

  state.simulationEvents.push({ type: "spell-resolved", spell: "zap", side });
  spawnEffect(state, {
    x,
    y,
    lifetime: 0.42,
    radius,
    side,
    style: "zap"
  });
}
