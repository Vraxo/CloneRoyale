import { ticksToSeconds } from "../game/state";
import type { CardId, ReadonlyGameState, Side } from "../game/types";
import { formatBattleEvent } from "./battleEventFeed";
import type { BattleOverlay } from "./render/battleOverlay";

interface HudElements {
  pauseButton: HTMLButtonElement;
  stepBackButton: HTMLButtonElement;
  statusLabel: HTMLSpanElement;
  blueUnitsLabel: HTMLSpanElement;
  redUnitsLabel: HTMLSpanElement;
  blueTowersLabel: HTMLSpanElement;
  redTowersLabel: HTMLSpanElement;
  bluePlayedLabel: HTMLSpanElement;
  redPlayedLabel: HTMLSpanElement;
  eventFeed: HTMLOListElement;
  matchResult: HTMLDivElement;
  resultTitle: HTMLHeadingElement;
  resultSummary: HTMLParagraphElement;
  playAgainButton: HTMLButtonElement;
  leaveResultButton: HTMLButtonElement;
  watchReplayButton: HTMLButtonElement;
}

export interface BattleHud {
  update(game: ReadonlyGameState, selectedCard: CardId | null, paused: boolean, placementMessage: string, canStepBack: boolean, playerSide?: Side, replayTick?: number, replayDuration?: number): void;
  setPaused(paused: boolean, game: ReadonlyGameState): void;
  handCardAt(clientX: number, clientY: number): number | null;
  destroy(): void;
}

function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error("Missing required element: #" + id);
  return found as T;
}

function findElements(): HudElements {
  return {
    pauseButton: element<HTMLButtonElement>("pause"),
    stepBackButton: element<HTMLButtonElement>("step-back"),
    statusLabel: element<HTMLSpanElement>("match-status"),
    blueUnitsLabel: element<HTMLSpanElement>("blue-units"),
    redUnitsLabel: element<HTMLSpanElement>("red-units"),
    blueTowersLabel: element<HTMLSpanElement>("blue-towers"),
    redTowersLabel: element<HTMLSpanElement>("red-towers"),
    bluePlayedLabel: element<HTMLSpanElement>("blue-played"),
    redPlayedLabel: element<HTMLSpanElement>("red-played"),
    eventFeed: element<HTMLOListElement>("event-feed"),
    matchResult: element<HTMLDivElement>("match-result"),
    resultTitle: element<HTMLHeadingElement>("result-title"),
    resultSummary: element<HTMLParagraphElement>("result-summary"),
    playAgainButton: element<HTMLButtonElement>("play-again"),
    leaveResultButton: element<HTMLButtonElement>("leave-result"),
    watchReplayButton: element<HTMLButtonElement>("watch-replay")
  };
}

export function phaseLabel(state: ReadonlyGameState): string {
  switch (state.phase) {
    case "regulation": return "Regulation";
    case "overtime": return "Overtime";
    case "tiebreaker": return "Tiebreaker";
    case "finished": return "Battle complete";
  }
}

function towerHealth(game: ReadonlyGameState, side: Side): number {
  return game.towers.filter((tower) => tower.side === side && tower.hp > 0).length;
}

function crownCount(game: ReadonlyGameState, side: Side): number {
  const enemyKing = game.towers.find((tower) => tower.side !== side && tower.kind === "king");
  if (enemyKing && enemyKing.hp <= 0) return 3;

  return game.towers.filter((tower) =>
    tower.side !== side && tower.kind === "princess" && tower.hp <= 0
  ).length;
}

function updateStatistics(elements: HudElements, game: ReadonlyGameState, playerSide: Side): void {
  const opponentSide = playerSide === "blue" ? "red" : "blue";
  elements.blueUnitsLabel.textContent = game.units.filter((unit) => unit.side === playerSide).length.toString();
  elements.redUnitsLabel.textContent = game.units.filter((unit) => unit.side === opponentSide).length.toString();
  elements.blueTowersLabel.textContent = towerHealth(game, playerSide).toString();
  elements.redTowersLabel.textContent = towerHealth(game, opponentSide).toString();
  elements.bluePlayedLabel.textContent = game.sides[playerSide].cardsPlayed.toString();
  elements.redPlayedLabel.textContent = game.sides[opponentSide].cardsPlayed.toString();
  const yourLabel = document.getElementById("your-side-label");
  const opponentLabel = document.getElementById("opponent-side-label");
  if (yourLabel) {
    yourLabel.textContent = playerSide.toUpperCase() + (playerSide === "blue" ? " · SOUTH" : " · NORTH");
    yourLabel.classList.toggle("blue-text", playerSide === "blue");
    yourLabel.classList.toggle("red-text", playerSide === "red");
  }
  if (opponentLabel) {
    opponentLabel.textContent = opponentSide.toUpperCase() + (opponentSide === "blue" ? " · SOUTH" : " · NORTH");
    opponentLabel.classList.toggle("blue-text", opponentSide === "blue");
    opponentLabel.classList.toggle("red-text", opponentSide === "red");
  }
}

function updateEventFeed(elements: HudElements, game: ReadonlyGameState): void {
  elements.eventFeed.replaceChildren(...game.events.map((event) => {
    const item = document.createElement("li");
    item.textContent = formatBattleEvent(event);
    return item;
  }));
}

function updateMatchResult(elements: HudElements, game: ReadonlyGameState, paused: boolean, playerSide: Side): void {
  elements.watchReplayButton.hidden = document.body.dataset.replayAvailable !== "true" || document.body.dataset.replaying === "true";
  if (!game.gameOver || document.body.dataset.replaying === "true") {
    if (!paused) elements.statusLabel.textContent = phaseLabel(game);
    elements.matchResult.hidden = true;
    return;
  }

  elements.statusLabel.textContent = game.winner === "draw"
    ? "Draw"
    : (game.winner === "blue" ? "Blue" : "Red") + " wins";
  elements.resultTitle.textContent = game.winner === "draw"
    ? "Draw"
    : game.winner === playerSide ? "Victory" : "Defeat";
  elements.resultSummary.textContent = "Crowns " + crownCount(game, playerSide) + " – " + crownCount(game, playerSide === "blue" ? "red" : "blue");
  const online = document.body.dataset.online === "true";
  elements.playAgainButton.textContent = online ? "Rematch" : "Play again";
  elements.leaveResultButton.hidden = !online;
  elements.matchResult.hidden = false;
}

function updateReplayControls(replayTick: number, replayDuration: number, paused: boolean): void {
  const replayTime = document.getElementById("replay-time");
  if (replayTime) {
    const format = (seconds: number): string => {
      const safe = Math.max(0, Math.floor(seconds));
      return String(Math.floor(safe / 60)).padStart(2, "0") + ":" + String(safe % 60).padStart(2, "0");
    };
    replayTime.textContent = format(ticksToSeconds(replayTick)) + " / " + format(ticksToSeconds(replayDuration));
  }
  const replayPlayButton = document.getElementById("replay-play");
  if (replayPlayButton && document.body.dataset.replaying === "true") {
    replayPlayButton.textContent = paused ? "▶ PLAY" : "Ⅱ PAUSE";
  }
}

function placementStatus(game: ReadonlyGameState, paused: boolean, placementMessage: string): string {
  if (game.gameOver) return "Match complete.";
  if (paused) return "Resume to continue playing.";
  return placementMessage;
}

export function createBattleHud(overlay: BattleOverlay): BattleHud {
  const elements = findElements();

  return {
    setPaused(paused, game): void {
      elements.pauseButton.innerHTML = paused ? "▶ &nbsp; Resume" : "Ⅱ &nbsp; Pause";
      elements.statusLabel.textContent = game.gameOver
        ? phaseLabel(game)
        : paused ? "Paused" : phaseLabel(game);
    },

    update(game, selectedCard, paused, placementMessage, canStepBack, playerSide = "blue", replayTick = 0, replayDuration = 0): void {
      elements.stepBackButton.disabled = !canStepBack || game.gameOver;
      elements.leaveResultButton.hidden = document.body.dataset.online !== "true" || !game.gameOver;
      const timeline = document.getElementById("replay-timeline");
      if (timeline instanceof HTMLInputElement && document.body.dataset.replaying === "true") {
        timeline.max = String(Math.max(1, replayDuration));
        timeline.value = String(replayTick);
      }

      updateReplayControls(replayTick, replayDuration, paused);
      updateStatistics(elements, game, playerSide);
      updateEventFeed(elements, game);
      updateMatchResult(elements, game, paused, playerSide);

      overlay.update(game, selectedCard, placementStatus(game, paused, placementMessage), playerSide);
    },

    handCardAt(clientX, clientY): number | null {
      return overlay.handCardAt(clientX, clientY);
    },

    destroy(): void {
      overlay.destroy();
    }
  };
}
