interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform?: string }>;
}

type InstallPlatform = "ios" | "android" | "desktop";

export function initializeInstallPrompt(): void {
  const button = document.querySelector<HTMLButtonElement>("#install-game");
  const helpPanel = document.querySelector<HTMLElement>("#install-help");
  const closeButton = document.querySelector<HTMLButtonElement>("#close-install-help");
  const helpDescription = document.querySelector<HTMLElement>("#install-help-description");
  const helpSteps = document.querySelector<HTMLOListElement>("#install-help-steps");
  const helpNote = document.querySelector<HTMLElement>("#install-help-note");
  if (!button) return;
  const installControl = button as HTMLButtonElement;

  const isIosDevice = /iphone|ipad|ipod/i.test(navigator.userAgent)
    || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isAndroidDevice = /android/i.test(navigator.userAgent);
  const platform: InstallPlatform = isIosDevice ? "ios" : isAndroidDevice ? "android" : "desktop";
  const standaloneQuery = window.matchMedia("(display-mode: standalone)");
  const isStandalone = (): boolean => standaloneQuery.matches
    || (navigator as Navigator & { standalone?: boolean }).standalone === true;

  let deferredPrompt: InstallPromptEvent | null = null;
  let previousFocus: HTMLElement | null = null;

  function setSteps(steps: string[]): void {
    if (!helpSteps) return;
    helpSteps.replaceChildren(...steps.map(step => {
      const item = document.createElement("li");
      item.textContent = step;
      return item;
    }));
  }

  function closeHelp(): void {
    if (!helpPanel) return;
    helpPanel.hidden = true;
    previousFocus?.focus();
    previousFocus = null;
  }

  function openHelp(): void {
    if (!helpPanel) return;
    previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : installControl;
    if (platform === "ios") {
      if (helpDescription) helpDescription.textContent = "Install Clone Royale from Safari:";
      setSteps([
        "Open this page in Safari if you are using another browser.",
        "Tap the Share installControl.",
        "Scroll down and choose Add to Home Screen.",
        "Tap Add to finish."
      ]);
      if (helpNote) helpNote.textContent = "Launch Clone Royale from its new Home Screen icon. Offline solo play is available after the game files have been saved on this device.";
    } else {
      if (helpDescription) helpDescription.textContent = "If your browser did not show an automatic install prompt:";
      setSteps([
        "Open your browser menu (⋮ or the Share menu).",
        "Choose Install app or Add to Home Screen, if available.",
        "Confirm the installation."
      ]);
      if (helpNote) helpNote.textContent = "The wording varies by browser. If you do not see an install option, open this page in Chrome or Edge and try again.";
    }
    helpPanel.hidden = false;
    closeButton?.focus();
  }

  function hideInstallButton(): void {
    installControl.hidden = true;
    deferredPrompt = null;
  }

  if (isStandalone()) hideInstallButton();
  else if (platform === "ios" || platform === "android") {
    installControl.hidden = false;
    installControl.textContent = platform === "ios" ? "＋ ADD TO HOME SCREEN" : "＋ INSTALL APP";
    installControl.addEventListener("click", () => {
      if (deferredPrompt) void runNativePrompt();
      else openHelp();
    });
  }

  async function runNativePrompt(): Promise<void> {
    const prompt = deferredPrompt;
    if (!prompt) {
      openHelp();
      return;
    }
    deferredPrompt = null;
    installControl.disabled = true;
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (choice.outcome === "accepted") installControl.hidden = true;
      else installControl.hidden = false;
    } catch {
      installControl.hidden = false;
    } finally {
      installControl.disabled = false;
    }
  }

  closeButton?.addEventListener("click", closeHelp);
  helpPanel?.addEventListener("click", event => {
    if (event.target === helpPanel) closeHelp();
  });
  helpPanel?.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      event.preventDefault();
      closeHelp();
    }
  });

  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    deferredPrompt = event as InstallPromptEvent;
    if (!isStandalone()) {
      installControl.hidden = false;
      installControl.textContent = "＋ INSTALL APP";
    }
  });

  window.addEventListener("appinstalled", () => {
    hideInstallButton();
    closeHelp();
  });

  standaloneQuery.addEventListener("change", event => {
    if (event.matches) {
      hideInstallButton();
      closeHelp();
    }
  });
}
