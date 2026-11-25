export function initializeUpdateManager(): void {
  if (!("serviceWorker" in navigator)) return;

  const updatePanel = document.querySelector<HTMLElement>("#app-update");
  const updateButton = document.querySelector<HTMLButtonElement>("#app-update-button");
  if (!updatePanel || !updateButton) return;

  let registration: ServiceWorkerRegistration | null = null;
  let applyingUpdate = false;

  function showUpdate(): void {
    updatePanel!.hidden = false;
  }

  function checkWaitingWorker(): void {
    if (registration?.waiting && navigator.serviceWorker.controller) showUpdate();
  }

  function watchInstallingWorker(worker: ServiceWorker | null): void {
    worker?.addEventListener("statechange", () => {
      if (worker.state === "installed") checkWaitingWorker();
    });
  }

  updateButton.addEventListener("click", () => {
    if (applyingUpdate || !registration?.waiting) return;
    applyingUpdate = true;
    updateButton.disabled = true;
    updateButton.textContent = "UPDATING…";
    registration.waiting.postMessage({ type: "SKIP_WAITING" });
  });

  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (applyingUpdate) window.location.reload();
  });

  navigator.serviceWorker.register("/service-worker.js", { updateViaCache: "none" })
    .then(value => {
      registration = value;
      checkWaitingWorker();

      registration.addEventListener("updatefound", () => {
        watchInstallingWorker(registration?.installing ?? null);
      });
      watchInstallingWorker(registration.installing);

      if (document.visibilityState === "visible") {
        void registration.update().catch(() => {
          // A failed update check never affects the currently installed game.
        });
      }
    })
    .catch(() => {
      // Service-worker support is optional; the browser game remains playable.
    });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible" || !registration) return;
    void registration.update().catch(() => {
      // Retry naturally on the next foreground visit.
    });
  });
}
