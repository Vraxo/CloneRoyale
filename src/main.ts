import { initializeInstallPrompt } from "./pwa/installPrompt";
import { initializeNetworkStatus } from "./pwa/networkStatus";
import { initializeOfflineSetup } from "./pwa/offlineSetup";
import { initializeUpdateManager } from "./pwa/updateManager";

initializeOfflineSetup();
initializeUpdateManager();
initializeInstallPrompt();
initializeNetworkStatus();

const parameters = new URLSearchParams(window.location.search);
const mode = parameters.get("mode") ?? "player";

if (mode === "3d-prototype") {
  await import("./battle/render3d/threeArenaPrototype.css");
  await import("./battle/render3d/threeArenaPrototype");
} else if (mode === "simulation") {
  await import("./simulationMain");
} else {
  await import("./app/styles.css");
  await import("./gameMain");
}

export {};
