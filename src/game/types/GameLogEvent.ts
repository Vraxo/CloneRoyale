import type { CardId } from "./CardId";
import type { Side } from "./Side";

export type GameLogEvent =
  | { type: "battle-started" }
  | { type: "card-played"; side: Side; cardId: CardId }
  | { type: "tower-destroyed"; side: Side; towerKind: "king" | "princess" }
  | { type: "match-phase-changed"; phase: "overtime" | "tiebreaker" }
  | { type: "match-ended"; winner: Side | "draw"; reason: "king-tower" | "crowns" | "overtime" | "tiebreaker" };
