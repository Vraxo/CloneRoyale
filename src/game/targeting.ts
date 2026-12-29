import type { GameState, Tower, Unit } from "./types";
import { otherSide } from "./state";
import { distanceBetween, hasAppeared, isLiveUnit, targetRadius } from "./targets";

type UnitTargetingState = Pick<GameState, "units">;
type TowerTargetingState = Pick<GameState, "towers">;

type TargetingUnit = Pick<Unit, "side" | "transform" | "targeting">;
type LaneUnit = Pick<Unit, "side" | "lane" | "transform">;

export function findEnemyUnit(
  state: UnitTargetingState,
  unit: TargetingUnit,
  detectionRange: number,
  buildingsOnly = false,
  includeTargetRadius = false
): Unit | null {
  let nearest: Unit | null = null;
  let nearestDistance = detectionRange;

  for (const candidate of state.units) {
    if (candidate.side === unit.side || !isLiveUnit(candidate)) continue;
    if (!hasAppeared(candidate)) continue;
    if (buildingsOnly && candidate.kind !== "building") continue;
    if (!unit.targeting.canTargetAir && candidate.kind === "troop" && candidate.movement.isAir) continue;

    const distance = distanceBetween(candidate.transform, unit.transform);
    const effectiveDistance = distance - (includeTargetRadius ? targetRadius(candidate) : 0);
    if (effectiveDistance < nearestDistance) {
      nearest = candidate;
      nearestDistance = effectiveDistance;
    }
  }

  return nearest;
}

export function findEnemyTower(state: TowerTargetingState, unit: LaneUnit): Tower | null {
  const enemySide = otherSide(unit.side);
  const princess = state.towers.find((tower) =>
    tower.side === enemySide && tower.kind === "princess" && tower.lane === unit.lane && tower.hp > 0
  );
  const king = state.towers.find((tower) =>
    tower.side === enemySide && tower.kind === "king" && tower.hp > 0
  );

  if (!king) return princess ?? null;
  if (!princess) return king;

  const princessDistance = distanceBetween(princess, unit.transform);
  const kingDistance = distanceBetween(king, unit.transform);

  return kingDistance < princessDistance ? king : princess;
}

type TowerTarget = Pick<Unit, "id" | "transform" | "collision">;

export function findTowerTarget(
  tower: Pick<Tower, "side" | "range" | "x" | "y">,
  units: readonly Unit[]
): TowerTarget | null {
  let nearest: TowerTarget | null = null;
  let nearestDistance = tower.range;

  for (const unit of units) {
    if (unit.side === tower.side || !isLiveUnit(unit)) continue;
    if (!hasAppeared(unit)) continue;

    const distance = distanceBetween(unit.transform, tower) - targetRadius(unit);
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearest = unit;
    }
  }

  return nearest;
}

