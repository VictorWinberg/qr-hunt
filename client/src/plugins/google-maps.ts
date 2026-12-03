import Vue from "vue";
import * as VueGoogleMaps from "vue2-google-maps";

Vue.use(VueGoogleMaps, {
  load: {
    key: import.meta.env.VITE_APP_GOOGLE_API_KEY || "",
    v: "beta"
  }
});
