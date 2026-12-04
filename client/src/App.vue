<template>
  <div id="app">
    <SignIn />
    <Header />
    <router-view v-slot="{ Component }">
      <keep-alive>
        <component :is="Component" :key="$route.name" />
      </keep-alive>
    </router-view>
    <QRScanner v-if="scanning" />
    <transition name="fade">
      <Popup v-if="popup" />
    </transition>
    <Footer />
  </div>
</template>

<script>
import { defineComponent } from "vue";
import { mapState } from "pinia";
import { useScanStore } from "@/store/store-scan";
import { usePopupStore } from "@/store/store-popup";
import Header from "@/components/Header.vue";
import Footer from "@/components/Footer.vue";
import SignIn from "@/components/SignIn.vue";
import QRScanner from "@/components/QRScanner.vue";
import Popup from "@/components/Popup.vue";

export default defineComponent({
  name: "App",
  components: { Header, Footer, SignIn, QRScanner, Popup },
  computed: {
    ...mapState(useScanStore, ["scanning"]),
    ...mapState(usePopupStore, ["popup"])
  }
});
</script>

<style lang="scss">
#app {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  font-family: Avenir, Helvetica, Arial, sans-serif;
  color: $text-color;
  text-align: center;
  background-color: $primary-color;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  -webkit-tap-highlight-color: transparent;
}

@font-face {
  font-family: Syne;
  src:
    local("Syne"),
    url("./assets/fonts/Syne/Syne-Regular.ttf") format("truetype");
}
</style>
