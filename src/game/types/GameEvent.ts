import type { CardId } from "./CardId";
import type { Side } from "./Side";
import type { UnitType } from "./Unit";

export type GameEvent =
  | { type: "unit-deployed"; unitId: number; unitType: UnitType; side: Side }
  | { type: "unit-attacked"; unitId: number; unitType: UnitType; side: Side }
  | { type: "unit-attack-impact"; unitId: number; unitType: UnitType; side: Side }
  | { type: "unit-died"; unitId: number; unitType: UnitType; side: Side }
  | { type: "unit-stepped"; unitId: number; unitType: UnitType; side: Side }
  | { type: "spell-cast"; cardId: CardId; side: Side }
  | { type: "spell-resolved"; spell: "zap"; side: Side }
  | { type: "projectile-exploded"; projectileStyle: "fireball"; side: Side }
  | { type: "projectile-volley-landed"; spell: "arrows"; volleyIndex: 0 | 1 | 2 }
  | { type: "projectile-hit"; targetKind: "unit" | "tower"; side: Side }
  | { type: "tower-attacked"; towerId: number; towerKind: "king" | "princess"; side: Side }
  | { type: "tower-activated"; towerId: number; side: Side }
  | { type: "tower-destroyed"; towerId: number; towerKind: "king" | "princess"; side: Side }
  | { type: "match-phase-changed"; phase: "overtime" | "tiebreaker" }
  | { type: "match-ended"; winner: Side | "draw" }
  | { type: "countdown-started"; seconds: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 }
  | { type: "elixir-boost-started"; multiplier: 2 | 3 };
