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

  let startingBattle = false;

  function updatePreparation(progress: number, message: string): void {
    const overlay = document.getElementById("battle-preparation");
    const status = document.getElementById("battle-preparation-status");
    const progressBar = document.getElementById("battle-preparation-progress");
    const progressValue = document.getElementById("battle-preparation-percent");

    if (status) status.textContent = message;
    if (progressBar) {
      progressBar.setAttribute("aria-valuenow", String(progress));
      const fill = progressBar.querySelector<HTMLElement>("span");
      if (fill) fill.style.width = progress + "%";
    }
    if (progressValue) progressValue.textContent = progress + "%";
    if (overlay) overlay.hidden = false;
  }

  async function startSoloBattle(): Promise<void> {
    if (startingBattle) return;
    startingBattle = true;
    suspendBattleActivity();

    try {
      document.body.dataset.preparingBattle = "true";
      updatePreparation(12, "Getting the battlefield ready…");
      await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));

      updatePreparation(48, "Preparing arena graphics…");
      await battle.renderer.prepare();

      updatePreparation(82, "Creating your match…");
      battle.startNewBattle();
      updatePreparation(100, "Ready to battle!");
      await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));

      setGameScreen("battle");
    } catch (error) {
      console.warn("Battle preparation failed; continuing with normal rendering.", error);
      battle.startNewBattle();
      setGameScreen("battle");
    } finally {
      const overlay = document.getElementById("battle-preparation");
      if (overlay) overlay.hidden = true;
      delete document.body.dataset.preparingBattle;
      startingBattle = false;
    }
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
