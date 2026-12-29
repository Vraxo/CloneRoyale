import type { Tower, Unit } from "./types";

export interface Point {
  x: number;
  y: number;
}

/** Units and towers share the same circular footprint, stored in different shapes. */
export type CircularTarget = Pick<Unit, "transform" | "collision"> | Pick<Tower, "x" | "y" | "radius">;

export function targetRadius(target: CircularTarget): number {
  return "collision" in target ? target.collision.radius : target.radius;
}

export function distanceBetween(first: Point, second: Point): number {
  return Math.hypot(first.x - second.x, first.y - second.y);
}

/** A unit is in play while it has hit points left. */
export function isLiveUnit(unit: Pick<Unit, "health">): boolean {
  return unit.health.hp > 0;
}

/** Units that are still in their pre-landing delay cannot be targeted or hit. */
export function hasAppeared(unit: Pick<Unit, "deployment">): boolean {
  return unit.deployment.appearanceDelay <= 0;
}
