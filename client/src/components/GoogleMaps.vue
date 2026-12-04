<template>
  <GmapMap
    ref="mapRef"
    :center="mapCoords"
    :zoom="mapZoom"
    :options="{
      mapId: '153063bbe11287f1',
      gestureHandling: 'greedy',
      zoomControl: true,
      zoomControlOptions: { position: 3 },
      scaleControl: false,
      rotateControl: false,
      mapTypeControl: false,
      fullscreenControl: false,
      clickableIcons: false,
      draggable: !spotDetailsOpen
    }"
    :class="mapContainerClass"
    @click="onMapClick"
    @dragend="handleDrag"
    @zoom_changed="handleZoom"
    @heading_changed="heading => (mapHeading = heading)"
    @tilt_changed="tilt => (mapTilt = tilt)"
  >
    <GmapInfoWindow
      :options="infoWindow.options"
      :position="infoWindow.coords"
      :opened="infoWindow.open"
      @closeclick="infoWindow.open = false"
    />

    <GmapMarker
      v-if="userCoords"
      :position="userCoords"
      :z-index="100"
      :icon="{
        url: icons.positionMarker,
        anchor: { x: 12, y: 12 }
      }"
      @click="centerMapToUser"
    />
    <GmapMarker
      v-else
      :position="{ lat: 0, lng: 0 }"
      :z-index="100"
      :icon="{
        url: icons.spinner,
        anchor: { x: 50, y: 50 },
        scaledSize: { width: 100, height: 100 }
      }"
      :label="locationDisabledLabel"
      @click="centerMapToUser"
    />

    <GmapCircle
      v-if="userCoords"
      :center="userCoords"
      :radius="20"
      :options="userAccuracyCircleOptions"
    />

    <GmapMarker
      v-for="(marker, index) in markers"
      :key="index"
      :position="{ lat: Number(marker.lat), lng: Number(marker.lng) }"
      :clickable="!spotDetailsOpen"
      :icon="getIcon(marker)"
      @click="() => onMarkerClick(marker)"
    />

    <GmapCircle
      v-for="(marker, index) in markers.filter(m => !m.missing)"
      :key="`${index}-c`"
      :center="{ lat: Number(marker.lat), lng: Number(marker.lng) }"
      :radius="15"
      :options="qrSpotCircleOptions"
    />

    <GmapMarker
      v-for="(marker, index) in recent(markers)"
      :key="`${index}-o`"
      :position="{ lat: Number(marker.lat), lng: Number(marker.lng) }"
      :clickable="false"
      :icon="{
        url: icons.puff,
        anchor: { x: 32, y: 32 },
        scaledSize: { width: 64, height: 64 }
      }"
    />

    <GmapPolyline
      v-if="routePath.length"
      :path="routePath"
      :options="routePolylineOptions"
    />

    <GmapMarker
      v-if="routeStartMarker && routeEndpointsSame && !routeEndpointsDraggable"
      :position="routeStartMarker"
      :z-index="130"
      :label="routeEndpointLabel('A/B', '10px')"
      :icon="routeEndpointIcon('brand', 14)"
    />

    <GmapMarker
      v-if="
        routeStartMarker && (routeEndpointsDraggable || !routeEndpointsSame)
      "
      :position="routeStartMarker"
      :draggable="routeEndpointsDraggable"
      :z-index="131"
      :label="routeEndpointLabel('A')"
      :icon="routeEndpointIcon('start', 11)"
      @dragend="event => onRouteEndpointDrag('start', event)"
    />

    <GmapMarker
      v-if="routeEndMarker && (routeEndpointsDraggable || !routeEndpointsSame)"
      :position="routeEndMarker"
      :draggable="routeEndpointsDraggable"
      :z-index="132"
      :label="routeEndpointLabel('B')"
      :icon="routeEndpointIcon('end', 11)"
      @dragend="event => onRouteEndpointDrag('end', event)"
    />

    <GmapMarker
      v-for="(stop, index) in routeStops"
      :key="`route-${stop.id || index}`"
      :position="{ lat: Number(stop.lat), lng: Number(stop.lng) }"
      :z-index="120"
      :label="routeStopLabel(stop, index)"
      :icon="routeStopIcon(stop)"
      @click="() => select(stop)"
    />

    <div id="streak-button" class="control-button" @click="explainStreak">
      <div class="control-button__streak" :class="{ 'no-streak': !showStreak }">
        <Flame v-if="showStreak" />
        <p class="control-button__streak__count">
          {{ user.streak }}
        </p>
      </div>
    </div>

    <div id="position-button" class="control-button" @click="centerMapToUser">
      <img
        alt="My Location"
        class="control-button__icon"
        src="@/assets/position-button.svg"
      />
    </div>

    <div
      id="route-button"
      class="control-button"
      :class="{ active: routeOpen }"
      @click="toggleRoutePlanner"
    >
      <i class="fas fa-route control-button__fa"></i>
    </div>

    <div id="compass-button" class="control-button" @click="resetHeading">
      <div
        class="control-button__inner"
        :style="`transform: rotateX(-${mapTilt}deg)`"
      >
        <img
          :style="`transform: rotate(-${mapHeading}deg)`"
          alt="Compass"
          class="control-button__icon"
          src="@/assets/compass.svg"
        />
      </div>
    </div>
  </GmapMap>
</template>

<script>
import Vue from "vue";
import { mapState, mapActions } from "pinia";
import { useUserStore } from "@/store/store-user";
import { usePopupStore } from "@/store/store-popup";
import { useQRSpotStore } from "@/store/store-qr-spot";
import { useRouteStore } from "@/store/store-route";
import { EVENT_TYPE, QR_SPOT_MODE, QR_SPOT_PANEL } from "@/constants";
import { api } from "@/utils/api";
import Flame from "@/components/Flame.vue";
import EventBus from "@/plugins/event-bus";
import { now, parse } from "@/plugins/dayjs";
import { mapTheme } from "@/theme/tokens";
import { isRouteStopCollectedToday } from "@/route-planning/spotCollection";
import positionMarker from "@/assets/position-marker.svg";
import spinner from "@/assets/spinner.svg";
import puff from "@/assets/puff.svg";
import markerMissing from "@/assets/qr-spot-marker--missing.svg";
import markerStale from "@/assets/qr-spot-marker--stale.svg";
import markerNew from "@/assets/qr-spot-marker--new.svg";
import markerUsed from "@/assets/qr-spot-marker--used.svg";
import markerFree from "@/assets/qr-spot-marker--free.svg";

export default Vue.extend({
  components: {
    Flame
  },
  data() {
    const { mapCoords, mapZoom } = localStorage;
    return {
      infoWindow: {
        coords: null,
        open: false,
        options: {
          content: "",
          pixelOffset: {
            width: 0,
            height: -35
          }
        }
      },
      mapCoords: mapCoords ? JSON.parse(mapCoords) : { lat: 0, lng: 0 },
      mapZoom: mapZoom ? Number(mapZoom) : 14,
      mapHeading: 0,
      mapTilt: 0,
      QR_SPOT_MODE,
      icons: { positionMarker, spinner, puff },
      zoomChange: -1
    };
  },
  computed: {
    ...mapState(useQRSpotStore, ["map", "qrSpot", "mode", "panel", "markers"]),
    ...mapState(useUserStore, ["user"]),
    ...mapState(useRouteStore, {
      routeOpen: "open",
      routePlan: "plan"
    }),
    ...mapState(useRouteStore, {
      routePath: "routePath",
      routeStartMarker: "effectiveStart",
      routeEndMarker: "effectiveEnd",
      routeEndpointsSame: "routeEndpointsSame",
      routeEndpointsDraggable: "routeEndpointsDraggable"
    }),
    ...mapState(useUserStore, { userCoords: "coords" }),
    showStreak() {
      return this.user.streak > 2;
    },
    spotDetailsOpen() {
      return this.panel === QR_SPOT_PANEL.SHOW_DETAILS;
    },
    mapContainerClass() {
      if (this.spotDetailsOpen) {
        return ["collapsed-map", "collapsed-map--spot"];
      }
      if (this.routeOpen) {
        return ["collapsed-map", "collapsed-map--route"];
      }
      return ["expanded-map"];
    },
    routeStops() {
      return (this.routePlan && this.routePlan.stops) || [];
    },
    locationDisabledLabel() {
      return {
        text: "Please enable location access",
        fontSize: "1rem",
        color: mapTheme.primary
      };
    },
    userAccuracyCircleOptions() {
      return {
        clickable: false,
        fillColor: mapTheme.userAccuracyFill,
        fillOpacity: "0.15",
        strokeColor: mapTheme.white,
        strokeOpacity: "0.5",
        strokeWeight: "2"
      };
    },
    qrSpotCircleOptions() {
      return {
        clickable: false,
        fillColor: mapTheme.markerBrown,
        fillOpacity: "0.2",
        strokeColor: mapTheme.markerBrown,
        strokeOpacity: "0.5",
        strokeWeight: "2"
      };
    },
    routePolylineOptions() {
      return {
        clickable: false,
        strokeColor: mapTheme.brandLight,
        strokeOpacity: 0.9,
        strokeWeight: 4
      };
    }
  },
  watch: {
    mapCoords(newCoords) {
      localStorage.setItem("mapCoords", JSON.stringify(newCoords));
    },
    mapZoom(newZoom) {
      localStorage.setItem("mapZoom", newZoom);
    },
    panel() {
      if (this.spotDetailsOpen) {
        const position =
          this.mode === this.QR_SPOT_MODE.CREATE
            ? this.userCoords
            : this.qrSpot;
        setTimeout(
          () =>
            this.map.panTo(new google.maps.LatLng(position.lat, position.lng)),
          200
        );
      }
    }
  },
  created() {
    this.fetchQRSpots();
    EventBus.$on(EVENT_TYPE.QR_SPOTS_UPDATE, this.onQRSpotsUpdate);
  },
  beforeDestroy() {
    EventBus.$off(EVENT_TYPE.QR_SPOTS_UPDATE, this.onQRSpotsUpdate);
  },
  async mounted() {
    const map = await this.$refs.mapRef.$mapPromise;
    this.setMap(map);
    this.watchCurrentPosition();
    this.createMapElements();
  },
  methods: {
    ...mapActions(useQRSpotStore, ["setMap", "setMarkers"]),
    ...mapActions(useUserStore, ["setCoords"]),
    ...mapActions(useQRSpotStore, ["select", "deselect"]),
    ...mapActions(useRouteStore, {
      toggleRouteOpen: "toggleOpen",
      closeRoutePlanner: "close",
      seedRouteEndpoints: "seedEndpoints",
      setRouteEndpoint: "setEndpoint"
    }),
    onMapClick() {
      if (this.routeOpen) {
        this.closeRoutePlanner();
      }
      this.deselect();
    },
    onMarkerClick(marker) {
      this.select(marker);
    },
    onRouteEndpointDrag(point, event) {
      if (!event || !event.latLng) return;
      this.setRouteEndpoint({
        point,
        coords: {
          lat: event.latLng.lat(),
          lng: event.latLng.lng()
        }
      });
    },
    async fetchQRSpots() {
      const qrspots = await api.get("/api/qrspots");
      if (!qrspots.err) this.setMarkers(qrspots.data);
    },
    onQRSpotsUpdate() {
      this.fetchQRSpots();
    },
    createMapElements() {
      /** Create button for centering position at user */
      const {
        TOP_LEFT,
        RIGHT_BOTTOM,
        LEFT_BOTTOM
      } = google.maps.ControlPosition;
      const myStreak = document.getElementById("streak-button");
      const positionControl = document.getElementById("position-button");
      const routeControl = document.getElementById("route-button");
      const compassControl = document.getElementById("compass-button");

      this.map.controls[LEFT_BOTTOM].push(myStreak);
      this.map.controls[RIGHT_BOTTOM].push(positionControl);
      this.map.controls[RIGHT_BOTTOM].push(routeControl);
      this.map.controls[TOP_LEFT].push(compassControl);
    },
    toggleRoutePlanner() {
      if (!this.userCoords) {
        return;
      }
      const wasOpen = this.routeOpen;
      this.toggleRouteOpen();
      if (!wasOpen) {
        this.seedRouteEndpoints({ userCoords: this.userCoords });
      }
    },
    handleDrag() {
      if (!this.map) return;
      const center = this.map.getCenter();
      this.mapCoords = { lat: center.lat(), lng: center.lng() };
    },
    handleZoom(zoom) {
      clearTimeout(this.zoomChange);
      this.zoomChange = setTimeout(() => {
        this.mapZoom = zoom;
      }, 1000);
    },
    watchCurrentPosition() {
      const watchOptions = {
        timeout: 60 * 60 * 1000,
        maxAge: 0,
        enableHighAccuracy: true
      };

      navigator.geolocation.getCurrentPosition(
        ({ coords }) => {
          this.setCoords(coords);
          this.centerMapToUser({ zoom: false });
        },
        // eslint-disable-next-line no-console
        console.error,
        watchOptions
      );
      navigator.geolocation.watchPosition(
        ({ coords }) => this.setCoords(coords),
        // eslint-disable-next-line no-console
        console.error,
        watchOptions
      );
    },
    isStaleLastVisit(lastVisitedAt) {
      if (!lastVisitedAt) return false;
      return now()
        .subtract(6, "month")
        .isAfter(parse(lastVisitedAt));
    },
    routeStopCollectedToday(stop) {
      return isRouteStopCollectedToday(stop, this.markers);
    },
    routeEndpointLabel(text, fontSize = "12px") {
      return {
        text,
        color: mapTheme.white,
        fontWeight: "bold",
        fontSize
      };
    },
    routeEndpointIcon(kind, scale) {
      const fillByKind = {
        brand: mapTheme.brandLight,
        start: mapTheme.collected,
        end: mapTheme.routeEnd
      };
      return {
        path: 0,
        scale,
        fillColor: fillByKind[kind],
        fillOpacity: 1,
        strokeColor: mapTheme.primary,
        strokeWeight: 1
      };
    },
    routeStopLabel(stop, index) {
      const collected = this.routeStopCollectedToday(stop);
      return {
        text: String(index + 1),
        color: collected ? mapTheme.white : mapTheme.primary,
        fontWeight: "bold",
        fontSize: "12px"
      };
    },
    routeStopIcon(stop) {
      const collected = this.routeStopCollectedToday(stop);
      return {
        path: 0,
        scale: 10,
        fillColor: collected ? mapTheme.collected : mapTheme.brandLight,
        fillOpacity: 1,
        strokeColor: mapTheme.primary,
        strokeWeight: 1
      };
    },
    getIcon({ missing, collectedAt, lastVisitedAt }) {
      if (missing) {
        return markerMissing;
      }
      if (this.isStaleLastVisit(lastVisitedAt)) {
        return markerStale;
      }
      if (!collectedAt) {
        return markerNew;
      }
      if (now().isSame(collectedAt, "day")) {
        return markerUsed;
      }
      return markerFree;
    },
    centerMapToUser({ zoom = true }) {
      if (!this.userCoords) return;
      this.map.panTo(new google.maps.LatLng(this.userCoords));
      localStorage.setItem("mapCoords", JSON.stringify(this.userCoords));
      if (zoom && this.map.zoom < 15) this.map.setZoom(15);
    },
    explainStreak() {
      usePopupStore().setPopup({
        title: "Your streak",
        subtitle:
          "This number shows how many days in a row you have collected a QR shard. 🔥",
        options: [
          {
            name: "OK, got it!",
            type: "success",
            action: async () => {
              usePopupStore().setPopup(false);
            }
          }
        ]
      });
    },
    resetHeading() {
      if (this.mapHeading === 0 && this.mapTilt === 0) {
        this.map.setTilt(45);
      } else {
        this.map.setHeading(0);
        this.map.setTilt(0);
      }
    },
    recent(markers) {
      return markers.filter(m =>
        now()
          .subtract(1, "day")
          .isBefore(m.lastVisitedAt)
      );
    }
  }
});
</script>

<style lang="scss">
.control-button {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  margin: 10px 10px 0 10px;
  cursor: pointer;
  background-color: $white;
  border-radius: 2px;
  box-shadow: $shadow-color;

  &.active {
    background-color: $light-brand-color;
  }
}

.control-button__inner {
  transition: transform 500ms;
}

.control-button__icon {
  width: 70%;
}

.control-button__fa {
  font-size: 1.1rem;
  color: $primary-color;
}

.control-button__streak {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;

  &.no-streak {
    filter: opacity(0.1);
  }
}

.control-button__streak__count {
  position: absolute;
  font-family: "Syne", sans-serif;
  font-size: 300%;
  line-height: 1;
  color: $primary-color;
  text-shadow: -1px -1px 1px var(--color-primary-muted);
}

.vue-map-container {
  &.collapsed-map {
    transition: all 300ms 200ms;

    &.collapsed-map--spot {
      height: calc(100% - #{$qr-spot-panel-height});

      .gmnoprint,
      #streak-button,
      #position-button,
      #route-button {
        display: flex !important;
        opacity: 0;
      }
    }

    &.collapsed-map--route {
      height: $route-planner-panel-height;
    }
  }

  &.expanded-map {
    height: 100%;
    transition: all 300ms 0ms;

    .gmnoprint,
    #streak-button,
    #position-button,
    #route-button {
      display: flex !important;
      opacity: 1;
      transition: opacity 200ms 500ms;
    }
  }
}
</style>
