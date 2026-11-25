import { cardById } from "../game/cards";
import type { GameLogEvent } from "../game/types";

export function formatBattleEvent(event: GameLogEvent): string {
  switch (event.type) {
    case "battle-started":
      return "Both commanders are ready.";
    case "card-played":
      return (event.side === "blue" ? "Blue" : "Red") + " played " + cardById(event.cardId).name + ".";
    case "tower-destroyed":
      return (event.side === "blue" ? "Blue" : "Red") + " " + event.towerKind + " tower destroyed!";
    case "match-phase-changed":
      return event.phase === "overtime"
        ? "Overtime! The first tower destroyed wins."
        : "Tiebreaker! All remaining towers are taking damage.";
    case "match-ended":
      if (event.reason === "tiebreaker" && event.winner === "draw") return "The tiebreaker ended in a draw.";
      if (event.reason === "tiebreaker") return (event.winner === "blue" ? "Blue" : "Red") + " wins the tiebreaker!";
      if (event.reason === "king-tower") return (event.winner === "blue" ? "Blue" : "Red") + " wins by destroying the King Tower!";
      if (event.reason === "crowns") return (event.winner === "blue" ? "Blue" : "Red") + " wins on crowns!";
      return (event.winner === "blue" ? "Blue" : "Red") + " wins in overtime!";
  }
}
