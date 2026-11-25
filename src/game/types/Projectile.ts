import type { Side } from "./Side";
import type { ProjectileSource } from "./ProjectileSource";

export interface Projectile {
  id: number;
  side: Side;
  source: ProjectileSource;
  startX: number;
  startY: number;
  targetId: number | null;
  targetX: number;
  targetY: number;
  age: number;
  duration: number;
  damage: number;
  splashRadius: number;
  towerDamageMultiplier: number;
}
