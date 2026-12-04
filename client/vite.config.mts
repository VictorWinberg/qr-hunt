import { fileURLToPath, URL } from "node:url";

import vue from "@vitejs/plugin-vue2";
import { visualizer } from "rollup-plugin-visualizer";
import { defineConfig, loadEnv, Plugin } from "vite";
import { VitePWA } from "vite-plugin-pwa";

// VITE_* vars live in the repo root .env (same file as the server uses).
const envDir = fileURLToPath(new URL("..", import.meta.url));

// vue2-google-maps ships CommonJS mixed with .vue files, which Vite cannot
// bundle. Load its ESM source instead and replace the few require() calls.
// Goes away together with the library in the Vue 3 migration.
const gmapSrc = fileURLToPath(
  new URL("./node_modules/vue2-google-maps/src/", import.meta.url)
);
const vue2GoogleMapsEsm = (): Plugin => ({
  name: "vue2-google-maps-esm",
  enforce: "pre",
  transform(code, id) {
    if (!id.startsWith(gmapSrc) || id.includes("?vue")) return;
    return code
      .replace(
        /export default \(function \(x\) \{ return x\.default \|\| x \}\)\(require\('(.+?)'\)\)/,
        "import impl from '$1'\nexport default impl"
      )
      .replace(
        /const Cluster = [^]*?require\('\.\/components\/cluster'\)\)/,
        "const Cluster = undefined"
      );
  }
});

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
        "vue2-google-maps": `${gmapSrc}main.js`
      }
    },
    optimizeDeps: {
      exclude: ["vue2-google-maps"]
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
      vue2GoogleMapsEsm(),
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
