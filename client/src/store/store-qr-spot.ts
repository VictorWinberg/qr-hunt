import { EVENT_TYPE, QR_SPOT_PANEL, QR_SPOT_MODE } from "@/constants";
import { api } from "@/utils/api";
import Snackbar from "@/plugins/snackbar";
import EventBus from "@/plugins/event-bus";
import { defineStore } from "pinia";
import { markRaw } from "vue";
import { usePopupStore } from "./store-popup";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const emptyRecord = (): Record<string, any> => ({});

export const useQRSpotStore = defineStore("qrSpot", {
  state: () => ({
    map: null as google.maps.Map | null,
    qrSpot: emptyRecord(),
    mode: QR_SPOT_MODE.VIEW,
    panel: QR_SPOT_PANEL.HIDE,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    markers: [] as any[]
  }),
  actions: {
    setMap(value) {
      // Google Maps objects must not be wrapped in a reactive proxy.
      this.map = value ? markRaw(value) : value;
    },
    setMarkers(value) {
      this.markers = value;
    },
    setQRSpot(value) {
      this.qrSpot = value;
    },
    setMode(value) {
      this.mode = value;
    },
    setModalState(value) {
      this.panel = value;
    },
    async prompt({ qrcode }) {
      if (this.mode === QR_SPOT_MODE.REPLACE_CODE) {
        usePopupStore().setPopup({
          title: "Replace QR Code",
          subtitle: "Do you want to replace a QR Code?",
          options: [
            {
              name: "Replace",
              type: "success",
              action: async () => {
                usePopupStore().setPopup(false);
                this.setMode(QR_SPOT_MODE.EDIT);
                this.edit({ qrcode });
              }
            }
          ]
        });
        return;
      }

      this.setQRSpot({ qrcode });
      usePopupStore().setPopup({
        title: "New QR Spot",
        subtitle: "Do you want to create a QR Spot?",
        options: [
          {
            name: "Create",
            type: "success",
            action: async () => {
              usePopupStore().setPopup(false);
              this.setMode(QR_SPOT_MODE.CREATE);
              this.setModalState(QR_SPOT_PANEL.SHOW_DETAILS);
              this.updateQrSpotLocation();
            }
          }
        ]
      });
    },
    select(qrspot) {
      this.map?.panTo(new google.maps.LatLng(qrspot.lat, qrspot.lng));
      if (this.panel !== QR_SPOT_PANEL.SHOW_INFO) {
        const zoom = this.map?.getZoom();
        if (zoom !== undefined) this.map?.setZoom(zoom + 2);
        this.map?.setTilt(45);
      }
      this.setQRSpot(qrspot);
      this.setModalState(QR_SPOT_PANEL.SHOW_INFO);
    },
    deselect() {
      if (this.panel !== QR_SPOT_PANEL.HIDE) {
        const zoom = this.map?.getZoom();
        if (zoom !== undefined) this.map?.setZoom(zoom - 2);
        this.map?.setTilt(0);
      }
      this.setModalState(QR_SPOT_PANEL.HIDE);
      this.setMode(QR_SPOT_MODE.VIEW);
    },
    async create(payload) {
      const { data: qrspot, err } = await api.post("/api/qrspots", {
        body: JSON.stringify({ ...this.qrSpot, ...payload })
      });
      if (err) return;
      EventBus.$emit(EVENT_TYPE.QR_SPOTS_UPDATE);
      this.setQRSpot(qrspot);
      this.setMode(QR_SPOT_MODE.VIEW);
    },
    async edit(payload) {
      const { data: qrspot, err } = await api.put(
        "/api/qrspots/" + this.qrSpot.id,
        {
          body: JSON.stringify({ ...this.qrSpot, ...payload })
        }
      );
      if (err) return;
      EventBus.$emit(EVENT_TYPE.QR_SPOTS_UPDATE);
      this.setQRSpot(qrspot);
      this.setMode(QR_SPOT_MODE.VIEW);
    },
    updateQrSpotLocation() {
      this.setQRSpot({ ...this.qrSpot, lat: undefined, lng: undefined });

      navigator.geolocation.getCurrentPosition(
        async ({ coords }): Promise<void> => {
          const { qrSpot } = this;
          const { latitude: lat, longitude: lng } = coords;
          this.setQRSpot({ ...qrSpot, lat, lng });
        },
        err => {
          Snackbar.err("GeolocationError: " + err.message + " - retrying ...");
          this.updateQrSpotLocation();
        },
        {
          timeout: 10 * 1000,
          maximumAge: 10 * 1000
        }
      );
    }
  }
});
