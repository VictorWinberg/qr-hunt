import configPrettier from "@vue/eslint-config-prettier";
import {
  configureVueProject,
  defineConfigWithVueTs,
  vueTsConfigs
} from "@vue/eslint-config-typescript";
import pluginVue from "eslint-plugin-vue";
import globals from "globals";

// The components use plain <script> blocks, not lang="ts".
configureVueProject({ scriptLangs: ["ts", "js"] });

export default defineConfigWithVueTs(
  {
    name: "app/files-to-lint",
    files: ["**/*.{js,mjs,ts,mts,vue}"]
  },
  {
    name: "app/files-to-ignore",
    ignores: ["dist/**", "public/**", "coverage/**"]
  },
  pluginVue.configs["flat/recommended"],
  vueTsConfigs.recommended,
  {
    languageOptions: {
      globals: { ...globals.browser, APP_VERSION: "readonly" }
    },
    rules: {
      "no-debugger": process.env.NODE_ENV === "production" ? "error" : "off",
      "@typescript-eslint/explicit-function-return-type": "off",
      // Existing component names (Header, Footer, Popup, Home, ...) are kept.
      "vue/multi-word-component-names": "off",
      "vue/no-reserved-component-names": "off"
    }
  },
  configPrettier
);
