import type { Unit } from "../../game/types/Unit";
import type { Projectile } from "../../game/types/Projectile";
import type { Effect } from "../../game/types/Effect";

export function unitRenderIdentity(unit: Pick<Unit, "kind" | "type" | "side">): string {
  return unit.kind + ":" + unit.type + ":" + unit.side;
}

export function projectileRenderIdentity(projectile: Pick<Projectile, "source" | "side">): string {
  const source = projectile.source.kind === "unit"
    ? projectile.source.unitType
    : projectile.source.kind === "spell"
      ? projectile.source.cardId
      : "tower-" + projectile.source.towerKind;
  return source + ":" + projectile.side;
}

export function effectRenderIdentity(effect: Pick<Effect, "style" | "side" | "radius">): string {
  return effect.style + ":" + (effect.side ?? "none") + ":" + effect.radius;
}
