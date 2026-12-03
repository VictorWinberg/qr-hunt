/* eslint-disable no-console */

import { registerSW } from "virtual:pwa-register";
import Snackbar from "@/plugins/snackbar";

const whitelist = ["qr.codies.se"];

if (import.meta.env.PROD && whitelist.includes(location.hostname)) {
  registerSW({
    onRegisteredSW(): void {
      console.log("Service worker has been registered.");
    },
    onOfflineReady(): void {
      console.log("Content has been cached for offline use.");
    },
    onNeedRefresh(): void {
      console.log("New content is available; please refresh.");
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
