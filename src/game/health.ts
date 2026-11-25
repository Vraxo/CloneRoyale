import type { GameState } from "./types";
import { addEvent } from "./state";

export function damageTarget(state: GameState, targetId: number, damage: number): void {
  const unit = state.units.find((candidate) => candidate.id === targetId);
  if (unit) {
    const wasAlive = unit.health.hp > 0;
    unit.health.hp -= damage;
    if (wasAlive && unit.health.hp <= 0) {
      state.simulationEvents.push({ type: "unit-died", unitId: unit.id, unitType: unit.type, side: unit.side });
    }
    unit.presentation.hitAnim = Math.max(unit.presentation.hitAnim ?? 0, 0.16);
    state.effects.push({
      id: state.nextId++,
      x: unit.transform.x,
      y: unit.transform.y,
      age: 0,
      lifetime: 0.22,
      radius: 11,
      style: "hit"
    });
    if (wasAlive && unit.health.hp <= 0) {
      state.effects.push({
        id: state.nextId++,
        x: unit.transform.x,
        y: unit.transform.y,
        age: 0,
        lifetime: 0.42,
        radius: 25,
        style: "death",
        side: unit.side
      });
    }
    return;
  }

  const tower = state.towers.find((candidate) => candidate.id === targetId);
  if (!tower || tower.hp <= 0) return;

  tower.hp = Math.max(0, tower.hp - damage);
  state.effects.push({
    id: state.nextId++,
    x: tower.x,
    y: tower.y,
    age: 0,
    lifetime: 0.24,
    radius: 30,
    style: "hit",
    side: tower.side
  });

  if (tower.hp === 0) {
    state.effects.push({
      id: state.nextId++,
      x: tower.x,
      y: tower.y,
      age: 0,
      lifetime: 0.55,
      radius: 48,
      style: "death",
      side: tower.side
    });
  }

  if (tower.kind === "king" && !tower.activated) {
    tower.activated = true;
    state.simulationEvents.push({ type: "tower-activated", towerId: tower.id, side: tower.side });
  }

  if (tower.hp === 0) {
    addEvent(state, `${tower.side === "blue" ? "Blue" : "Red"} ${tower.kind} tower destroyed!`);

    if (tower.kind === "princess") {
      state.simulationEvents.push({ type: "tower-destroyed", towerId: tower.id, towerKind: "princess", side: tower.side });
      const king = state.towers.find((candidate) =>
        candidate.side === tower.side && candidate.kind === "king"
      );
      if (king && !king.activated) {
        king.activated = true;
        state.simulationEvents.push({ type: "tower-activated", towerId: king.id, side: king.side });
      }
    } else {
      state.simulationEvents.push({ type: "tower-destroyed", towerId: tower.id, towerKind: "king", side: tower.side });
    }
  }
}