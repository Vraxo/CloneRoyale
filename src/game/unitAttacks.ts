import type { GameState, Side, Tower, Unit } from "./types";
import { addProjectile } from "./projectiles";
import { getUnitAudioEvent } from "./unitAudio";

type AttackTarget = Pick<Unit, "id" | "transform"> | Pick<Tower, "id" | "x" | "y">;
type AttackingUnit = Pick<Unit, "side" | "type" | "transform" | "combat" | "presentation">;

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
  unit.presentation.attackAnim = 0.32;
  const attackSound = getUnitAudioEvent(unit.type, "attack");
  if (attackSound) state.audioEvents.push(attackSound);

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
    const hitSound = getUnitAudioEvent(unit.type, "hit");
    if (hitSound) state.audioEvents.push(hitSound);
    return;
  }

  const targetPosition = positionOf(target);
  const distance = Math.hypot(targetPosition.x - unit.transform.x, targetPosition.y - unit.transform.y);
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
    unit.combat.attack.style,
    distance / unit.combat.attack.speed
  );
}

