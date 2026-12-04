# qr-hunt-client

Vue 3 single-page app built with Vite. State lives in Pinia stores, routing in vue-router, translations in vue-i18n (`src/locales`), and the map is rendered with vue3-google-map.

## Prerequisite

- Node v22 (see `.nvmrc`)
- A root `.env` with `VITE_APP_GOOGLE_API_KEY` (see the root [README](../README.md))

## Project setup

```
npm install
```

### Compiles and hot-reloads for development

```
npm run dev
```

Serves the app on <http://localhost:8080> and proxies `/api` and `/auth` to the server on port 3000, so start the server first.

### Compiles and minifies for production

```
npm run build
```

Type checks with `vue-tsc` and writes the bundle to `dist`. `npm run preview` serves that build locally, and `npm run bundle-analyze` opens a size report.

### Lints and fixes files

```
npm run lint
npm run stylelint
```

`lint` runs ESLint (flat config in `eslint.config.mjs`) with Prettier (`.prettierrc.yml`) on scripts and templates. `stylelint` checks the SCSS in `src` (`.stylelintrc.yml`). Both apply fixes where they can.

### Runs unit tests

```
npm test
```

### Customize configuration

See [Vite Configuration Reference](https://vite.dev/config/).
