import { createApp } from "vue";

import App from "./App.vue";
import router from "./router";
import pinia from "./store/store";
import { i18nPlugin } from "./plugins/i18n";
import { initSentry } from "./plugins/sentry";
import { applyCssTheme } from "./theme/tokens";
import "./plugins/achievements";
import "./plugins/intro";
import "./plugins/welcome";
import "./registerServiceWorker";

import "./assets/scss/app.scss";
applyCssTheme();

const app = createApp(App);
initSentry(app);
app
  .use(pinia)
  .use(router)
  .use(i18nPlugin)
  .mount("#app");
