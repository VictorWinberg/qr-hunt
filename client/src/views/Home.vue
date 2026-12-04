<template>
  <div class="home">
    <div class="map-wrapper">
      <GoogleMaps />
      <RewindBanner />
      <UpdateBanner />
      <RoutePlanner />
      <QRSpot />
    </div>
  </div>
</template>

<script>
import { defineComponent } from "vue";
import GoogleMaps from "../components/GoogleMaps.vue";
import RoutePlanner from "../components/RoutePlanner.vue";
import QRSpot from "../components/QRSpot.vue";
import RewindBanner from "../components/RewindBanner.vue";
import UpdateBanner from "../components/UpdateBanner.vue";

export default defineComponent({
  name: "Home",
  components: { GoogleMaps, RoutePlanner, QRSpot, RewindBanner, UpdateBanner }
});
</script>

<style lang="scss">
.home {
  flex: 1;
  overflow: hidden;
}

.map-wrapper {
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100%;
}
</style>
