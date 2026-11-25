import type { GameEvent, TroopUnit, UnitType } from "./types";

const STEP_INTERVALS: Partial<Record<UnitType, number>> = {
  knight: 0.56,
  valkyrie: 0.58,
  "mini-pekka": 0.42,
  giant: 0.62,
  skeleton: 0.5,
  archer: 0.48,
  "baby-dragon": 0.58
};

export function updateUnitMovementEvents(
  unit: Pick<TroopUnit, "id" | "type" | "side" | "movement">,
  isMoving: boolean,
  events: GameEvent[],
  dt: number
): void {
  const interval = STEP_INTERVALS[unit.type];
  if (interval === undefined) return;

  if (isMoving) {
    unit.movement.stepCooldown = (unit.movement.stepCooldown ?? 0) - dt;
    if (unit.movement.stepCooldown <= 0) {
      events.push({ type: "unit-stepped", unitId: unit.id, unitType: unit.type, side: unit.side });
      unit.movement.stepCooldown = interval;
    }
  } else {
    unit.movement.stepCooldown = Math.min(unit.movement.stepCooldown ?? 0.12, 0.12);
  }
}
