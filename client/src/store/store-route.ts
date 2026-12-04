import {
  QR_SPOT_PANEL,
  ROUTE_PLAN_COUNT,
  ROUTE_PLAN_MODE,
  ROUTE_PLAN_TIME
} from "@/constants";
import { clamp, range } from "@/utils/number";
import { coordsEqual, Coords } from "@/utils/geo";
import i18n from "@/plugins/i18n";
import Snackbar from "@/plugins/snackbar";
import {
  planRouteAlternativesByCount,
  planRouteAlternativesByTime
} from "@/route-planning/alternatives";
import { RoutePlan, RouteSpot } from "@/route-planning/types";
import { defineStore } from "pinia";
import { useUserStore } from "./store-user";
import { useQRSpotStore } from "./store-qr-spot";

type RouteMode = "count" | "time";

function userCoordsToPoint(
  userCoords: { lat: number; lng: number } | null
): Coords | null {
  if (!userCoords) return null;
  return { lat: userCoords.lat, lng: userCoords.lng };
}

function resolvePlanningEndpoints(
  state: {
    start: Coords | null;
    end: Coords | null;
  },
  userCoords: Coords | null
): { start: Coords | null; end: Coords | null } {
  const start = state.start || userCoords;
  const end = state.end || userCoords;
  return { start, end };
}

export const useRouteStore = defineStore("route", {
  state: () => ({
    open: false,
    mode: ROUTE_PLAN_MODE.COUNT as RouteMode,
    countValue: ROUTE_PLAN_COUNT.default as number,
    timeValue: ROUTE_PLAN_TIME.default as number,
    plan: null as RoutePlan | null,
    alternatives: [] as RoutePlan[],
    planIndex: 0,
    warning: null as string | null,
    start: null as Coords | null,
    end: null as Coords | null
  }),
  actions: {
    setOpen(value: boolean) {
      this.open = value;
    },
    toggleOpen() {
      this.open = !this.open;
    },
    setMode(mode: RouteMode) {
      this.mode = mode;
    },
    setInputValue(value: number) {
      switch (this.mode) {
        case ROUTE_PLAN_MODE.TIME:
          this.timeValue = clamp(value, ROUTE_PLAN_TIME);
          break;
        case ROUTE_PLAN_MODE.COUNT:
          this.countValue = clamp(value, ROUTE_PLAN_COUNT);
          break;
      }
    },
    setAlternatives(alternatives: RoutePlan[]) {
      this.alternatives = alternatives;
      this.planIndex = 0;
      this.plan = alternatives[0] || null;
    },
    setPlanIndex(index: number) {
      if (!this.alternatives.length) return;
      const next =
        ((index % this.alternatives.length) + this.alternatives.length) %
        this.alternatives.length;
      this.planIndex = next;
      this.plan = this.alternatives[next];
    },
    setWarning(warning: string | null) {
      this.warning = warning;
    },
    setStart(coords: Coords) {
      this.start = { ...coords };
    },
    setEnd(coords: Coords) {
      this.end = { ...coords };
    },
    clear() {
      this.plan = null;
      this.alternatives = [];
      this.planIndex = 0;
      this.warning = null;
    },
    close() {
      this.setOpen(false);
    },
    seedEndpoints({ userCoords }: { userCoords: Coords | null }) {
      const coords = userCoordsToPoint(userCoords);
      if (!coords) return;
      if (!this.start) {
        this.setStart(coords);
      }
      if (!this.end) {
        this.setEnd(coords);
      }
    },
    setEndpoint({ point, coords }: { point: "start" | "end"; coords: Coords }) {
      this.clear();
      if (point === "start") this.setStart(coords);
      else this.setEnd(coords);
    },
    prevAlternative() {
      this.setPlanIndex(this.planIndex - 1);
    },
    nextAlternative() {
      this.setPlanIndex(this.planIndex + 1);
    },
    planRoute({
      markers,
      userCoords
    }: {
      markers: RouteSpot[];
      userCoords: Coords | null;
    }) {
      const gps = userCoordsToPoint(userCoords);
      const { start, end } = resolvePlanningEndpoints(this, gps);

      if (!start || !end) {
        return;
      }

      if (!this.start) {
        this.setStart(start);
      }
      if (!this.end) {
        this.setEnd(end);
      }

      const raw =
        this.mode === ROUTE_PLAN_MODE.TIME ? this.timeValue : this.countValue;
      const value = Math.max(1, Math.floor(raw) || 1);

      let alternatives: RoutePlan[] = [];
      let warning: string | null = null;

      if (this.mode === ROUTE_PLAN_MODE.COUNT) {
        alternatives = planRouteAlternativesByCount(markers, start, value, end);
        if (!alternatives.length) {
          Snackbar.warn(i18n.t("route-planner.empty-pool") as string);
          this.clear();
          return;
        }
        if (alternatives[0].stopCount < value) {
          warning = i18n.t("route-planner.partial-k", {
            actual: alternatives[0].stopCount,
            requested: value
          }) as string;
        }
      } else {
        alternatives = planRouteAlternativesByTime(markers, start, value, end);
        if (!alternatives.length) {
          Snackbar.warn(i18n.t("route-planner.time-too-short") as string);
          this.clear();
          return;
        }
      }

      this.setAlternatives(alternatives);
      this.setWarning(warning);
    }
  },
  getters: {
    inputValue: state =>
      state.mode === ROUTE_PLAN_MODE.TIME ? state.timeValue : state.countValue,
    countSelectOptions: () =>
      range(ROUTE_PLAN_COUNT.min, ROUTE_PLAN_COUNT.max, ROUTE_PLAN_COUNT.step),
    timeSelectOptions: () =>
      range(ROUTE_PLAN_TIME.min, ROUTE_PLAN_TIME.max, ROUTE_PLAN_TIME.step),
    selectOptions(): number[] {
      return this.mode === ROUTE_PLAN_MODE.TIME
        ? this.timeSelectOptions
        : this.countSelectOptions;
    },
    effectiveStart: (state): Coords | null => {
      if (state.plan) return state.plan.start;
      if (!state.open) return null;
      if (state.start) return state.start;
      return userCoordsToPoint(useUserStore().coords);
    },
    effectiveEnd: (state): Coords | null => {
      if (state.plan) return state.plan.end;
      if (!state.open) return null;
      if (state.end) return state.end;
      return userCoordsToPoint(useUserStore().coords);
    },
    routeEndpointsSame(): boolean {
      return coordsEqual(this.effectiveStart, this.effectiveEnd);
    },
    routeEndpointsDraggable: (state): boolean =>
      state.open && useQRSpotStore().panel !== QR_SPOT_PANEL.SHOW_DETAILS,
    routePath: state => {
      if (!state.plan || !state.plan.stops.length) return [];
      const { start, end, stops } = state.plan;
      return [
        start,
        ...stops.map(s => ({ lat: Number(s.lat), lng: Number(s.lng) })),
        end
      ];
    }
  }
});
