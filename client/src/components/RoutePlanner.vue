<template>
  <div class="route-planner-wrapper" :class="{ open }">
    <div class="route-planner-container">
      <h2 class="route-planner__title">{{ $t("route-planner.title") }}</h2>

      <div class="route-planner__modes">
        <button
          type="button"
          class="route-planner__mode"
          :class="{ active: mode === ROUTE_PLAN_MODE.COUNT }"
          @click="setMode(ROUTE_PLAN_MODE.COUNT)"
        >
          {{ $t("route-planner.mode-count") }}
        </button>
        <button
          type="button"
          class="route-planner__mode"
          :class="{ active: mode === ROUTE_PLAN_MODE.TIME }"
          @click="setMode(ROUTE_PLAN_MODE.TIME)"
        >
          {{ $t("route-planner.mode-time") }}
        </button>
      </div>

      <div class="route-planner__input-row">
        <span class="route-planner__input-label">
          {{
            mode === ROUTE_PLAN_MODE.COUNT
              ? $t("route-planner.input-count")
              : $t("route-planner.input-time")
          }}
        </span>
        <select
          :key="mode"
          :value="selectedOptionValue"
          class="route-planner__input"
          @change="onSelectChange"
        >
          <option v-for="n in selectOptions" :key="n" :value="String(n)">
            {{ n }}
          </option>
        </select>
      </div>

      <div class="route-planner__actions">
        <button
          type="button"
          class="route-planner__btn primary"
          @click="onPlan"
        >
          {{ $t("route-planner.plan") }}
        </button>
        <button
          v-if="plan"
          type="button"
          class="route-planner__btn"
          @click="clear"
        >
          {{ $t("route-planner.clear") }}
        </button>
      </div>

      <div v-if="plan" class="route-planner__summary">
        <div v-if="alternatives.length > 1" class="route-planner__alts">
          <button
            type="button"
            class="route-planner__alt-btn"
            :aria-label="$t('route-planner.prev-route')"
            @click="prevAlternative"
          >
            <i class="fas fa-chevron-left"></i>
          </button>
          <span>
            {{
              $t("route-planner.alternative", {
                current: planIndex + 1,
                total: alternatives.length
              })
            }}
          </span>
          <button
            type="button"
            class="route-planner__alt-btn"
            :aria-label="$t('route-planner.next-route')"
            @click="nextAlternative"
          >
            <i class="fas fa-chevron-right"></i>
          </button>
        </div>
        <p>
          {{
            $t("route-planner.summary", {
              count: plan.stopCount,
              distance: formatDistance(plan.totalMeters),
              minutes: plan.totalMinutes
            })
          }}
        </p>
        <p v-if="warning" class="route-planner__warning">{{ warning }}</p>
      </div>

      <ol v-if="plan" class="route-planner__stops">
        <li
          v-for="(stop, index) in plan.stops"
          :key="stop.id || index"
          class="route-planner__stop"
          @click="selectStop(stop)"
        >
          <span
            class="route-planner__stop-index"
            :class="{
              'route-planner__stop-index--collected': stopCollectedToday(stop)
            }"
          >
            {{ index + 1 }}
          </span>
          <span class="route-planner__stop-title">
            {{ stop.title }}
          </span>
          <span class="route-planner__stop-distance">
            {{ formatDistance(legDistance(index)) }}
          </span>
        </li>
      </ol>
    </div>
  </div>
</template>

<script>
import { defineComponent } from "vue";
import { mapState, mapActions } from "pinia";
import { useUserStore } from "@/store/store-user";
import { useQRSpotStore } from "@/store/store-qr-spot";
import { useRouteStore } from "@/store/store-route";
import {
  ROUTE_PLAN_COUNT,
  ROUTE_PLAN_MODE,
  ROUTE_PLAN_TIME
} from "@/constants";
import { distance, formatDistance } from "@/utils/geo";
import { isRouteStopCollectedToday } from "@/route-planning/spotCollection";

export default defineComponent({
  name: "RoutePlanner",
  data() {
    return { ROUTE_PLAN_MODE };
  },
  computed: {
    ...mapState(useRouteStore, [
      "open",
      "mode",
      "plan",
      "alternatives",
      "planIndex",
      "warning"
    ]),
    ...mapState(useQRSpotStore, ["markers"]),
    ...mapState(useRouteStore, ["inputValue", "selectOptions"]),
    ...mapState(useUserStore, { userCoords: "coords" }),
    selectedOptionValue() {
      const options = this.selectOptions;
      const current = Number(this.inputValue);
      if (options.includes(current)) return String(current);
      const fallback =
        this.mode === ROUTE_PLAN_MODE.TIME
          ? ROUTE_PLAN_TIME.default
          : ROUTE_PLAN_COUNT.default;
      return String(fallback);
    }
  },
  watch: {
    mode: {
      immediate: true,
      handler() {
        this.syncInputToOptions();
      }
    }
  },
  methods: {
    ...mapActions(useRouteStore, {
      setMode: "setMode",
      setInputValue: "setInputValue",
      planRoute: "planRoute",
      clearRoute: "clear",
      prevAlternative: "prevAlternative",
      nextAlternative: "nextAlternative"
    }),
    ...mapActions(useQRSpotStore, ["select"]),
    onSelectChange(event) {
      this.setInputValue(Number(event.target.value));
    },
    syncInputToOptions() {
      const options = this.selectOptions;
      const current = Number(this.inputValue);
      if (options.includes(current)) return;
      this.setInputValue(
        this.mode === ROUTE_PLAN_MODE.TIME
          ? ROUTE_PLAN_TIME.default
          : ROUTE_PLAN_COUNT.default
      );
    },
    onPlan() {
      this.planRoute({ markers: this.markers, userCoords: this.userCoords });
    },
    clear() {
      this.clearRoute();
    },
    selectStop(stop) {
      this.select(stop);
    },
    stopCollectedToday(stop) {
      return isRouteStopCollectedToday(stop, this.markers);
    },
    formatDistance,
    legDistance(index) {
      if (!this.plan) return 0;
      const prev = index === 0 ? this.plan.start : this.plan.stops[index - 1];
      const curr = this.plan.stops[index];
      return distance(
        { lat: Number(prev.lat), lng: Number(prev.lng) },
        { lat: Number(curr.lat), lng: Number(curr.lng) }
      );
    }
  }
});
</script>

<style lang="scss">
.route-planner-wrapper {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 5;
  height: 0;
  overflow: hidden;
  pointer-events: none;
  box-shadow: $bottom-sheet-shadow;
  transition:
    all 200ms 0ms,
    height 500ms;

  &.open {
    height: $route-planner-panel-height;
    pointer-events: auto;
  }
}

.route-planner-container {
  position: relative;
  box-sizing: border-box;
  height: 100%;
  padding: 1em 1em 3em;
  overflow: scroll;
  color: $text-color;
  background-color: $secondary-color;
  border-radius: 2px;
  box-shadow: $shadow-color;
}

.route-planner__title {
  margin: 0 0 0.75em;
  font-size: 1.25rem;
  font-weight: normal;
  transition: all 0.5s;
}

@mixin route-control {
  color: $text-color;
  cursor: pointer;
  background: $primary-color;
  border: solid var(--color-border-control) 1px;
  border-radius: 2px;
}

.route-planner__modes {
  display: flex;
  gap: 0.5em;
  max-width: 500px;
  margin: 0 auto 0.75em;
}

.route-planner__mode {
  @include route-control;

  flex: 1;
  padding: 0.5em;

  &.active {
    color: $primary-color;
    background: $light-brand-color;
    border-color: $light-brand-color;
  }
}

.route-planner__input-row {
  display: flex;
  gap: 1em;
  align-items: center;
  justify-content: space-between;
  max-width: 500px;
  margin: 0 auto 0.75em;
  font-size: 1rem;
}

.route-planner__input-label {
  flex: 1;
  min-width: 0;
  text-align: left;
}

.route-planner__input {
  @include route-control;

  box-sizing: border-box;
  flex-shrink: 0;
  width: 5.5em;
  padding: 0.4em 0.6em;
  text-align: center;
  text-align-last: center;
}

.route-planner__actions {
  display: flex;
  gap: 0.5em;
  max-width: 500px;
  margin: 0 auto 0.75em;
}

.route-planner__btn {
  @include route-control;

  flex: 1;
  height: 3em;
  padding: 0.6em;

  &.primary {
    color: $primary-color;
    background: $light-brand-color;
    border-color: $light-brand-color;
  }
}

.route-planner__summary {
  max-width: 500px;
  margin: 0 auto 0.75em;
  font-size: 1rem;

  p {
    margin: 0.25em 0;
  }
}

.route-planner__alts {
  display: flex;
  gap: 0.75em;
  align-items: center;
  justify-content: center;
  margin-bottom: 0.5em;
  font-size: 1rem;
}

.route-planner__alt-btn {
  @include route-control;

  display: flex;
  align-items: center;
  justify-content: center;
  width: 2em;
  height: 2em;
}

.route-planner__warning {
  color: $warning;
}

.route-planner__stops {
  max-width: 500px;
  padding: 0;
  margin: 0 auto;
  list-style: none;
}

.route-planner__stop {
  display: flex;
  gap: 0.75em;
  align-items: center;
  padding: 0.55em 0.25em;
  cursor: pointer;
  border-bottom: 1px solid rgba($white, 0.08);

  &:active {
    background: rgba($black, 0.15);
  }
}

.route-planner__stop-index {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 1.5em;
  height: 1.5em;
  font-size: 0.85rem;
  font-weight: 700;
  color: $primary-color;
  background: $light-brand-color;
  border-radius: 50%;

  &--collected {
    color: $white;
    background: var(--color-map-collected);
  }
}

.route-planner__stop-title {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  text-align: left;
  white-space: nowrap;
}

.route-planner__stop-distance {
  flex-shrink: 0;
  font-size: 1rem;
  color: $grey-200;
}
</style>
