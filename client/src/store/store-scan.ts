import { EVENT_TYPE, QR_SPOT_PANEL } from "@/constants";
import { api } from "@/utils/api";
import Snackbar from "@/plugins/snackbar";
import EventBus from "@/plugins/event-bus";
import { defineStore } from "pinia";
import { usePopupStore } from "./store-popup";
import { useQRSpotStore } from "./store-qr-spot";

export const useScanStore = defineStore("scan", {
  state: () => ({
    scanning: false
  }),
  actions: {
    toggleScan() {
      this.scanning = !this.scanning;
    },
    stopScan() {
      this.scanning = false;
    },
    async handleQR(qrcode): Promise<void> {
      const popupStore = usePopupStore();
      const qrSpotStore = useQRSpotStore();

      if (!qrcode) return Snackbar.warn("Warn: QR Code not caught on camera");

      const scanUrl = "/api/scan/" + encodeURIComponent(qrcode);
      const { data, err } = await api.get(scanUrl);
      if (err) return;
      if (!data.qrcode) return Snackbar.err("Error: 404 - Not found (QR Code)");

      // Create QR Spot
      if (!data.qrspot) {
        return qrSpotStore.prompt({ qrcode });
      }

      // QR Spot exists
      qrSpotStore.select(data.qrspot);

      // Do you want to collect QR Code?
      if (data.collectable) {
        return popupStore.setPopup({
          title: "Collect QR",
          subtitle: "Do you want to collect this QR Shard?",
          options: [
            {
              name: "Collect",
              type: "success",
              action: async () => {
                const { err } = await api.post("/api/qrshards", {
                  body: JSON.stringify({
                    qrspotId: data.qrspot.id,
                    userCoords: JSON.parse(localStorage.userCoords || null)
                  })
                });

                if (err) return;
                EventBus.$emit(EVENT_TYPE.QR_SPOTS_UPDATE);
                popupStore.setPopup(false);
                qrSpotStore.setModalState(QR_SPOT_PANEL.SHOW_DETAILS);
                EventBus.$emit(EVENT_TYPE.QR_SPOT_COMMENTS_UPDATE);
              }
            }
          ]
        });
      }

      // QR Code already collected
      popupStore.setPopup({
        title: "Collect QR",
        subtitle: "QR Code is already collected for today",
        options: [{ name: "Collect", type: "disabled" }]
      });
    }
  }
});
