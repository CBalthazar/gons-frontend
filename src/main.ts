import { createApp } from "vue";
import { createPinia } from "pinia";
import "@/assets/css/main.css";

import App from "./App.vue";
import router from "./router";
import { useAuthStore } from "./stores/auth";

const app = createApp(App);

app.config.errorHandler = (err, _instance, info) => {
  // Central hook: log to console in dev; plug Sentry/telemetry here later.
  console.error("[app-error]", info, err);
};

app.use(createPinia());
app.use(router);

// Mount immediately for fast first paint; the persisted session restores in
// the background (router guards await init() on first navigation if needed).
app.mount("#app");
await useAuthStore()
  .init()
  .finally(() => {
    // Warm the 3D world chunk in the background (marketplace stays fast).
    if (window.location.pathname !== "/world") {
      void import("./world/preload").then(({ preloadWorld }) => preloadWorld());
    }
  });
