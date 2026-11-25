import type { BattleMusic } from "../audio/battleMusic";
import type { ReplayRecordingSession } from "../game/replayRecording";
import type { BattleReplay } from "../game/replay";
import type { GameState } from "../game/types";
import { saveBattleReplay } from "../replays/replayStorage";
import type { ArenaRenderer } from "./render/arenaRenderer";

interface BattleCompletionOptions {
  game: GameState;
  replayRecording: ReplayRecordingSession;
  renderer: ArenaRenderer;
  music: BattleMusic;
  setSelectedCard(cardId: null): void;
  setReplayAvailable(available: boolean): void;
  setLastReplay(replay: BattleReplay): void;
  setPreviousGameOver(value: boolean): void;
  resetSimulation(): void;
  updateHud(): void;
}

export function completeBattle(options: BattleCompletionOptions): BattleReplay {
  const {
    game,
    replayRecording,
    renderer,
    music,
    setSelectedCard,
    setReplayAvailable,
    setLastReplay,
    setPreviousGameOver,
    resetSimulation,
    updateHud
  } = options;

  const replay = replayRecording.finish(game);
  setLastReplay(replay);
  setReplayAvailable(true);
  saveBattleReplay(replay);

  setSelectedCard(null);
  renderer.clearUnitPreview();
  music.stop();

  setPreviousGameOver(true);
  resetSimulation();
  updateHud();
  return replay;
}
