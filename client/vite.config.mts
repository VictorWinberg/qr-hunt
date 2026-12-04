import { fileURLToPath, URL } from "node:url";

import vue from "@vitejs/plugin-vue";
import { visualizer } from "rollup-plugin-visualizer";
import { defineConfig, loadEnv } from "vite";
import { VitePWA } from "vite-plugin-pwa";

// VITE_* vars live in the repo root .env (same file as the server uses).
const envDir = fileURLToPath(new URL("..", import.meta.url));

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, envDir, "VITE_");
  const appVersion =
    process.env.VITE_APP_VERSION || env.VITE_APP_VERSION || "local";

  return {
    envDir,
    define: {
      APP_VERSION: JSON.stringify(appVersion)
    },
    resolve: {
      alias: {
        "@": fileURLToPath(new URL("./src", import.meta.url)),
        // The package's "browser" export is a UMD build, which pulls in a
        // second (CJS) copy of Vue including the template compiler.
        "vue3-google-map": fileURLToPath(
          new URL(
            "./node_modules/vue3-google-map/dist/index.mjs",
            import.meta.url
          )
        )
      }
    },
    server: {
      port: 8080,
      proxy: {
        "^/api": { target: "http://localhost:3000" },
        "^/auth": { target: "http://localhost:3000", changeOrigin: false }
      }
    },
    css: {
      preprocessorOptions: {
        scss: {
          additionalData: `@use "@/assets/scss/variables" as *;\n`
        }
      }
    },
    plugins: [
      vue(),
      VitePWA({
        // Same URL as the Vue CLI build, so installed apps pick up the new worker.
        filename: "service-worker.js",
        injectRegister: false,
        manifest: false,
        workbox: {
          globPatterns: ["**/*.{js,css,html,ico,png,svg,woff2,ttf}"],
          globIgnores: ["fontawesome/webfonts/*.{svg,ttf}"],
          navigateFallbackDenylist: [/^\/auth/, /^\/api/, /^\/\.well-known/]
        }
      }),
      mode === "analyze" &&
        visualizer({ open: true, filename: "dist/stats.html" })
    ]
  };
});
