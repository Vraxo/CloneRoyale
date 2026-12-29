import type { GameState, Side, Tower, Unit } from "./types";
import { addProjectile } from "./projectiles";
import { distanceBetween } from "./targets";

type AttackTarget = Pick<Unit, "id" | "transform"> | Pick<Tower, "id" | "x" | "y">;
type AttackingUnit = Pick<Unit, "id" | "side" | "type" | "transform" | "combat">;

function positionOf(target: AttackTarget): { x: number; y: number } {
  return "transform" in target ? target.transform : target;
}

export type PendingMeleeAttack = {
  targetId: number;
  damage: number;
  side: Side;
  x: number;
  y: number;
  splashRadius: number;
  effectStyle: "slash" | "blunt" | "spin";
};

export function attackUnit(
  state: GameState,
  unit: AttackingUnit,
  target: AttackTarget,
  pendingMeleeAttacks: PendingMeleeAttack[]
): void {
  unit.combat.attackCooldown = unit.combat.attackInterval;
  state.simulationEvents.push({ type: "unit-attacked", unitId: unit.id, unitType: unit.type, side: unit.side });

  if (unit.combat.attack.type === "melee") {
    const targetPosition = positionOf(target);
    pendingMeleeAttacks.push({
      targetId: target.id,
      damage: unit.combat.damage,
      side: unit.side,
      x: targetPosition.x,
      y: targetPosition.y,
      splashRadius: unit.combat.splashRadius,
      effectStyle: unit.type === "valkyrie" ? "spin" : unit.type === "giant" ? "blunt" : "slash"
    });
    state.simulationEvents.push({ type: "unit-attack-impact", unitId: unit.id, unitType: unit.type, side: unit.side });
    return;
  }

  const targetPosition = positionOf(target);
  const distance = distanceBetween(targetPosition, unit.transform);
  addProjectile(
    state,
    unit.side,
    unit.transform.x,
    unit.transform.y,
    target.id,
    targetPosition.x,
    targetPosition.y,
    unit.combat.damage,
    unit.combat.splashRadius,
    { kind: "unit", unitType: unit.type },
    distance / unit.combat.attack.speed
  );
}

