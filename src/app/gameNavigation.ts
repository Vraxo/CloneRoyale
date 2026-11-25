import type { BattleController } from "./battleController";
import type { createMenuAudio } from "../audio/menuAudio";
import type { BattleLoopControl } from "../battle/battleLoop";

type MenuAudio = ReturnType<typeof createMenuAudio>;

type GameNavigationOptions = {
  battle: BattleController;
  menuAudio: MenuAudio;
  setBattleLoopActive: BattleLoopControl;
  setGameMenuOpen: (open: boolean) => void;
  openLobby: () => void;
};

export function createGameNavigation(options: GameNavigationOptions) {
  const { battle, menuAudio, setBattleLoopActive, setGameMenuOpen, openLobby } = options;
  let currentScreen: "home" | "battle" = "home";

  function updateBattleActivity(): void {
    const active = currentScreen === "battle" && !document.hidden;
    battle.renderer.setActive(active);
    setBattleLoopActive(active);
  }

  function suspendBattleActivity(): void {
    battle.renderer.setActive(false);
    setBattleLoopActive(false);
  }

  function setGameScreen(screen: "home" | "battle"): void {
    currentScreen = screen;
    document.body.dataset.screen = screen;
    updateBattleActivity();

    if (screen === "battle") {
      menuAudio.stopMusic();
      setGameMenuOpen(false);
    } else {
      menuAudio.startMusic();
    }
  }

  function startSoloBattle(): void {
    battle.startNewBattle();
    setGameScreen("battle");
  }

  document.body.dataset.screen = "home";
  updateBattleActivity();
  document.addEventListener("visibilitychange", updateBattleActivity);
  window.addEventListener("pagehide", suspendBattleActivity);
  window.addEventListener("pageshow", updateBattleActivity);

  document.addEventListener("click", event => {
    if (document.body.dataset.screen !== "home" || !(event.target instanceof Element)) return;
    const button = event.target.closest("button");
    if (!button) return;
    if (button.id === "menu-play") menuAudio.playLaunch();
    else if (button.id === "menu-settings") menuAudio.playTransition();
    else menuAudio.playButton();
  }, true);

  document.getElementById("menu-play")?.addEventListener("click", startSoloBattle);
  document.getElementById("menu-online")?.addEventListener("click", openLobby);
  document.getElementById("menu-settings")?.addEventListener("click", () => setGameMenuOpen(true));

  return { setGameScreen, startSoloBattle };
}
