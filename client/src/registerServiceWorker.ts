import { shallowRef } from "vue";
import { registerSW } from "virtual:pwa-register";
import Snackbar from "@/plugins/snackbar";

const whitelist = ["qr.codies.se"];

// Set once a new version is waiting; calling it activates it and reloads.
export const update = shallowRef<(() => Promise<void>) | null>(null);

if (import.meta.env.PROD && whitelist.includes(location.hostname)) {
  const updateSW = registerSW({
    onRegisteredSW(): void {
      console.log("Service worker has been registered.");
    },
    onOfflineReady(): void {
      console.log("Content has been cached for offline use.");
    },
    onNeedRefresh(): void {
      update.value = updateSW;
    },
    onRegisterError(error): void {
      if (navigator.onLine) {
        console.error("Error during service worker registration:", error);
        return;
      }
      console.log(
        "No internet connection found. App is running in offline mode."
      );
      Snackbar.warn("No internet connection found. App is offline.");
    }
  });
}
