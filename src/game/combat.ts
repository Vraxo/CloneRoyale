import type { GameState } from "./types";
import { damageTarget } from "./health";
import { moveUnitTowardTarget, keepGroundUnitsOnBridges } from "./movement";
import { resolveUnitCollisions } from "./collision";
import { updateUnitLifetime } from "./lifetime";
import { updateUnitDeployment } from "./unitDeployment";
import { updateUnitMovementEvents } from "./unitMovementEvents";
import { findEnemyUnit, findEnemyTower } from "./targeting";

import { attackUnit, type PendingMeleeAttack } from "./unitAttacks";

export function updateUnits(state: GameState, dt: number): void {
  const pendingMeleeAttacks: PendingMeleeAttack[] = [];

  for (const unit of state.units) {
    if (unit.health.hp <= 0) continue;

    if (updateUnitDeployment(state, unit, dt)) continue;

    unit.presentation.hitAnim = Math.max(0, (unit.presentation.hitAnim ?? 0) - dt);

    if ((unit.stunRemaining ?? 0) > 0) {
      unit.stunRemaining = Math.max(0, (unit.stunRemaining ?? 0) - dt);
      if (unit.kind === "troop") unit.movement.isMoving = false;
      continue;
    }

    unit.combat.attackCooldown = Math.max(0, unit.combat.attackCooldown - dt);
    unit.presentation.attackAnim = Math.max(0, unit.presentation.attackAnim - dt);

    if (updateUnitLifetime(unit, dt)) continue;

    if (unit.kind === "building") {
      const target = findEnemyUnit(state, unit, unit.combat.range, false, true);
      if (target && unit.combat.attackCooldown <= 0) attackUnit(state, unit, target, pendingMeleeAttacks);
      continue;
    }

    unit.movement.isMoving = false;

    const detectionRange = Math.max(105, unit.combat.range + 65);
    const enemy = findEnemyUnit(state, unit, detectionRange, unit.targeting.targetsBuildingsOnly);

    if (enemy) {
      const distance = Math.hypot(enemy.transform.x - unit.transform.x, enemy.transform.y - unit.transform.y);
      if (distance <= unit.combat.range + enemy.collision.radius) {
        if (unit.combat.attackCooldown <= 0) attackUnit(state, unit, enemy, pendingMeleeAttacks);
      } else {
        moveUnitTowardTarget(state, unit, enemy.transform.x, enemy.transform.y, dt, enemy.id);
      }
      continue;
    }

    const tower = findEnemyTower(state, unit);
    if (!tower) continue;

    const towerDistance = Math.hypot(tower.x - unit.transform.x, tower.y - unit.transform.y);
    if (towerDistance <= unit.combat.range + tower.radius) {
      if (unit.combat.attackCooldown <= 0) attackUnit(state, unit, tower, pendingMeleeAttacks);
    } else {
      moveUnitTowardTarget(state, unit, tower.x, tower.y, dt, tower.id);
    }
  }

  for (const attack of pendingMeleeAttacks) {
    state.effects.push({
      id: state.nextId++, x: attack.x, y: attack.y, age: 0, lifetime: 0.28,
      radius: 25, style: attack.effectStyle, side: attack.side
    });
    if (attack.splashRadius <= 0) {
      damageTarget(state, attack.targetId, attack.damage);
      continue;
    }

    for (const target of state.units) {
      if (target.side === attack.side || target.health.hp <= 0) continue;
      if (target.deployment.appearanceDelay > 0) continue;
      if (target.kind === "troop" && target.movement.isAir) continue;
      const distance = Math.hypot(target.transform.x - attack.x, target.transform.y - attack.y);
      if (distance <= attack.splashRadius + target.collision.radius) {
        damageTarget(state, target.id, attack.damage);
      }
    }

    for (const tower of state.towers) {
      if (tower.side === attack.side || tower.hp <= 0) continue;
      const distance = Math.hypot(tower.x - attack.x, tower.y - attack.y);
      if (distance <= attack.splashRadius + tower.radius) {
        damageTarget(state, tower.id, attack.damage);
      }
    }
  }

  for (const unit of state.units) {
    if (unit.health.hp <= 0 || unit.kind === "building") continue;

    updateUnitMovementEvents(unit, state.simulationEvents, dt);
  }

  resolveUnitCollisions(state);
  keepGroundUnitsOnBridges(state.units);
}
