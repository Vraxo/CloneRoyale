import type { GameEvent } from "../../game/types";

const ATTACK_ANIMATION_SECONDS = 0.32;
const MOVEMENT_ANIMATION_GRACE_SECONDS = 0.12;
const MOVEMENT_THRESHOLD_SQUARED = 0.01;
const FULL_TURN = Math.PI * 2;

interface UnitPosition {
  id: number;
  transform: { x: number; y: number };
}

export class UnitAnimationState {
  private readonly attackEndsAt = new Map<number, number>();
  private readonly previousPositions = new Map<number, { x: number; y: number }>();
  private readonly lastMovedAt = new Map<number, number>();

  public consume(events: readonly GameEvent[], time: number): void {
    for (const event of events) {
      if (event.type === "unit-attacked") {
        this.attackEndsAt.set(event.unitId, time + ATTACK_ANIMATION_SECONDS);
      }
    }
  }

  public sync(units: readonly UnitPosition[], time: number): void {
    const activeIds = new Set(units.map(unit => unit.id));
    for (const unit of units) {
      const previous = this.previousPositions.get(unit.id);
      if (previous) {
        const dx = unit.transform.x - previous.x;
        const dy = unit.transform.y - previous.y;
        if (dx * dx + dy * dy > MOVEMENT_THRESHOLD_SQUARED) {
          this.lastMovedAt.set(unit.id, time);
        }
      }
      this.previousPositions.set(unit.id, { x: unit.transform.x, y: unit.transform.y });
    }

    for (const [unitId, endTime] of this.attackEndsAt) {
      if (!activeIds.has(unitId) || endTime <= time) this.attackEndsAt.delete(unitId);
    }
    for (const unitId of this.previousPositions.keys()) {
      if (!activeIds.has(unitId)) this.previousPositions.delete(unitId);
    }
    for (const unitId of this.lastMovedAt.keys()) {
      if (!activeIds.has(unitId)) this.lastMovedAt.delete(unitId);
    }
  }

  public isMoving(unit: UnitPosition, time: number): boolean {
    const lastMoved = this.lastMovedAt.get(unit.id);
    return lastMoved !== undefined && time - lastMoved <= MOVEMENT_ANIMATION_GRACE_SECONDS;
  }

  public animationOffset(unitId: number): number {
    let value = Math.imul(unitId ^ 0x9e3779b9, 0x85ebca6b);
    value = Math.imul(value ^ (value >>> 13), 0xc2b2ae35);
    value ^= value >>> 16;
    return (value >>> 0) / 0x100000000 * FULL_TURN;
  }

  public attackRemaining(unitId: number, time: number): number {
    return Math.max(0, (this.attackEndsAt.get(unitId) ?? time) - time);
  }

  public reset(): void {
    this.attackEndsAt.clear();
    this.previousPositions.clear();
    this.lastMovedAt.clear();
  }
}
