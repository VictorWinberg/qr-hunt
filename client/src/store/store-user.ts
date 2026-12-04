import { defineStore } from "pinia";
import { EVENT_TYPE } from "@/constants";
import EventBus from "@/plugins/event-bus";
import { Coords } from "@/utils/geo";

const { userCoords } = localStorage;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const emptyRecord = (): Record<string, any> => ({});

export const useUserStore = defineStore("user", {
  state: () => ({
    user: emptyRecord(),
    coords: (userCoords ? JSON.parse(userCoords) : null) as Coords | null,
    isAuthenticated: false,
    status: "pending",
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    leaderboard: null as any
  }),
  actions: {
    setAuth(payload) {
      const { isAuthenticated = false, ...user } = payload;
      if (isAuthenticated) {
        this.isAuthenticated = true;
        this.status = "success";
        this.user = user;
      } else {
        this.isAuthenticated = false;
        this.status = "unauthenticated";
        this.user = {};
      }
      EventBus.$emit(EVENT_TYPE.AUTH_CHANGE, payload);
    },
    setCoords({ latitude, longitude }) {
      this.coords = { lat: latitude, lng: longitude };
      localStorage.userCoords = JSON.stringify(this.coords);
    },
    setLeaderboard(leaderboard) {
      this.leaderboard = leaderboard;
    }
  }
});
