import type { GameState, Side } from "./types";
import { damageTarget } from "./health";
import { distanceBetween, hasAppeared, isLiveUnit, targetRadius } from "./targets";

export interface AreaDamage {
  /** Attacker side; friendly units and towers are never hit. */
  side: Side;
  x: number;
  y: number;
  /** Reach measured from the impact point to each target's edge. */
  radius: number;
  unitDamage: number;
  towerDamage: number;
  /** Melee splash cannot reach flying troops. */
  skipAirTroops?: boolean;
  /** When set, surviving units and towers are stunned for this long. */
  stunDuration?: number;
}

/** Applies damage to every enemy unit and tower within reach of an impact point. */
export function applyAreaDamage(state: GameState, area: AreaDamage): void {
  const { side, x, y, radius } = area;
  const impact = { x, y };

  for (const unit of state.units) {
    if (unit.side === side || !isLiveUnit(unit) || !hasAppeared(unit)) continue;
    if (area.skipAirTroops && unit.kind === "troop" && unit.movement.isAir) continue;
    if (distanceBetween(impact, unit.transform) > radius + targetRadius(unit)) continue;

    damageTarget(state, unit.id, area.unitDamage);
    if (area.stunDuration !== undefined && isLiveUnit(unit)) {
      unit.stunRemaining = Math.max(unit.stunRemaining ?? 0, area.stunDuration);
    }
  }

  for (const tower of state.towers) {
    if (tower.side === side || tower.hp <= 0) continue;
    if (distanceBetween(impact, tower) > radius + tower.radius) continue;

    damageTarget(state, tower.id, area.towerDamage);
    if (area.stunDuration !== undefined && tower.hp > 0) {
      tower.stunRemaining = Math.max(tower.stunRemaining ?? 0, area.stunDuration);
    }
  }
}
