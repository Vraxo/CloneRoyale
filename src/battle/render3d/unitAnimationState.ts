import type { GameEvent } from "../../game/types";
import type { Unit } from "../../game/types/Unit";

const ATTACK_ANIMATION_SECONDS = 0.32;
const FULL_TURN = Math.PI * 2;

export class UnitAnimationState {
  private readonly attackEndsAt = new Map<number, number>();

  public consume(events: readonly GameEvent[], time: number): void {
    for (const event of events) {
      if (event.type === "unit-attacked") {
        this.attackEndsAt.set(event.unitId, time + ATTACK_ANIMATION_SECONDS);
      }
    }
  }

  public sync(units: readonly Unit[], time: number): void {
    const activeIds = new Set(units.map(unit => unit.id));
    for (const [unitId, endTime] of this.attackEndsAt) {
      if (!activeIds.has(unitId) || endTime <= time) this.attackEndsAt.delete(unitId);
    }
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
  }
}
