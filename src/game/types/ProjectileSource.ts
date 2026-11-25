import type { CardId } from "./CardId";
import type { UnitType } from "./Unit";

export type ProjectileSource =
  | { kind: "unit"; unitType: UnitType }
  | { kind: "spell"; cardId: CardId }
  | { kind: "tower"; towerKind: "king" | "princess" };
