import type { GameState, Unit } from "./types";

type DeployingUnit = Pick<Unit, "id" | "deployment" | "type" | "transform" | "collision" | "side">;
type DeploymentState = Pick<GameState, "nextId" | "effects" | "simulationEvents">;

export function updateUnitDeployment(
  state: DeploymentState,
  unit: DeployingUnit,
  dt: number
): boolean {
  const appearanceDelay = unit.deployment.appearanceDelay;
  if (appearanceDelay > 0) {
    const remaining = Math.max(0, appearanceDelay - dt);
    unit.deployment.appearanceDelay = remaining;
    if (remaining <= 0) {
      state.simulationEvents.push({ type: "unit-deployed", unitId: unit.id, unitType: unit.type, side: unit.side });

      state.effects.push({
        id: state.nextId++,
        x: unit.transform.x,
        y: unit.transform.y,
        age: 0,
        lifetime: 0.62,
        radius: Math.max(22, unit.collision.radius * 2.2),
        style: "deployment",
        side: unit.side
      });
    }

    return true;
  }

  const remaining = unit.deployment.remaining;
  if (remaining <= 0) return false;

  unit.deployment.remaining = Math.max(0, remaining - dt);
  return true;
}
