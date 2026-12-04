<template>
  <div class="admin">
    <div v-if="!printTiles.length" class="admin__manage">
      <h1 class="admin__title">{{ $t("admin.title") }}</h1>
      <p class="admin__summary">
        {{ $t("admin.summary", { total: qrcodes.length, unused, linked }) }}
      </p>

      <form class="admin__generate" @submit.prevent="generate">
        <label for="admin-count">{{ $t("admin.generate-label") }}</label>
        <input
          id="admin-count"
          v-model.number="count"
          class="admin__count"
          type="number"
          inputmode="numeric"
          min="1"
          :max="MAX_GENERATE"
        />
        <button
          class="admin__button admin__button--primary"
          type="submit"
          :disabled="generating || !validCount"
        >
          <i class="fas fa-plus"></i>
          {{ $t("admin.generate") }}
        </button>
      </form>

      <div class="admin__actions">
        <button
          class="admin__button"
          type="button"
          :disabled="!unused"
          @click="print(unusedCodes)"
        >
          <i class="fas fa-print"></i>
          {{ $t("admin.print-unused", { count: unused }) }}
        </button>
        <button
          class="admin__button"
          type="button"
          :disabled="!selected.length"
          @click="print(selectedCodes)"
        >
          <i class="fas fa-print"></i>
          {{ $t("admin.print-selected", { count: selected.length }) }}
        </button>
      </div>

      <div class="admin__filters">
        <button
          v-for="option in filters"
          :key="option"
          class="admin__filter"
          :class="{ active: filter === option }"
          type="button"
          @click="filter = option"
        >
          {{ $t(`admin.filter-${option}`) }}
        </button>
      </div>

      <p v-if="loaded && !visibleCodes.length" class="admin__empty">
        {{ $t("admin.empty") }}
      </p>
      <table v-else-if="loaded" class="admin__table">
        <thead>
          <tr>
            <th class="admin__cell--check">
              <input
                type="checkbox"
                :checked="allVisibleSelected"
                :aria-label="$t('admin.select-all')"
                @change="toggleAllVisible"
              />
            </th>
            <th>{{ $t("admin.table-code") }}</th>
            <th>{{ $t("admin.table-spot") }}</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="qrcode in visibleCodes" :key="qrcode.uuid">
            <td class="admin__cell--check">
              <input
                v-model="selected"
                type="checkbox"
                :value="qrcode.uuid"
                :aria-label="shortCode(qrcode.uuid)"
              />
            </td>
            <td>
              <code class="admin__code" :title="qrcode.uuid">
                {{ shortCode(qrcode.uuid) }}
              </code>
              <div class="admin__date">{{ formatDate(qrcode.createdAt) }}</div>
            </td>
            <td>
              <template v-if="qrcode.qrspot">
                <div class="admin__spot">{{ qrcode.qrspot.title }}</div>
                <span
                  class="admin__badge"
                  :class="
                    qrcode.qrspot.active
                      ? 'admin__badge--active'
                      : 'admin__badge--inactive'
                  "
                >
                  {{
                    $t(
                      qrcode.qrspot.active
                        ? "admin.state-active"
                        : "admin.state-inactive"
                    )
                  }}
                </span>
                <span
                  v-if="qrcode.qrspot.missing"
                  class="admin__badge admin__badge--missing"
                >
                  {{ $t("admin.state-missing") }}
                </span>
              </template>
              <span v-else class="admin__badge">
                {{ $t("admin.state-unused") }}
              </span>
            </td>
            <td class="admin__cell--action">
              <button
                v-if="qrcode.qrspot && qrcode.qrspot.active"
                class="admin__icon-button"
                type="button"
                :title="$t('admin.show-on-map')"
                :aria-label="$t('admin.show-on-map')"
                @click="showOnMap(qrcode.qrspot)"
              >
                <i class="fas fa-map-marker-alt"></i>
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-else class="admin-print">
      <div class="admin-print__toolbar">
        <button class="admin__button" type="button" @click="closePrint">
          <i class="fas fa-arrow-left"></i>
          {{ $t("admin.print-back") }}
        </button>
        <span>{{ $t("admin.print-count", { count: printTiles.length }) }}</span>
        <button
          class="admin__button admin__button--primary"
          type="button"
          @click="openPrintDialog"
        >
          <i class="fas fa-print"></i>
          {{ $t("admin.print") }}
        </button>
      </div>
      <div class="admin-print__sheet">
        <div
          v-for="tile in printTiles"
          :key="tile.uuid"
          class="admin-print__tile"
        >
          <div class="admin-print__qr">
            <img class="admin-print__image" :src="tile.src" :alt="tile.uuid" />
            <img class="admin-print__logo" src="@/assets/logo.png" alt="" />
          </div>
          <div class="admin-print__label">{{ shortCode(tile.uuid) }}</div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { defineComponent, watch } from "vue";
import { api } from "@/utils/api";
import { useQRSpotStore } from "@/store/store-qr-spot";
import i18n from "@/plugins/i18n";

const MAX_GENERATE = 100;
const FILTERS = ["all", "unused", "linked"];

export default defineComponent({
  name: "Admin",
  data() {
    return {
      MAX_GENERATE,
      filters: FILTERS,
      filter: "all",
      qrcodes: [],
      selected: [],
      count: 10,
      loaded: false,
      generating: false,
      printTiles: []
    };
  },
  computed: {
    unusedCodes() {
      return this.qrcodes.filter(({ qrspot }) => !qrspot);
    },
    selectedCodes() {
      return this.qrcodes.filter(({ uuid }) => this.selected.includes(uuid));
    },
    visibleCodes() {
      if (this.filter === "unused") return this.unusedCodes;
      if (this.filter === "linked") {
        return this.qrcodes.filter(({ qrspot }) => qrspot);
      }
      return this.qrcodes;
    },
    unused() {
      return this.unusedCodes.length;
    },
    linked() {
      return this.qrcodes.length - this.unused;
    },
    validCount() {
      const { count } = this;
      return Number.isInteger(count) && count >= 1 && count <= MAX_GENERATE;
    },
    allVisibleSelected() {
      return (
        this.visibleCodes.length > 0 &&
        this.visibleCodes.every(({ uuid }) => this.selected.includes(uuid))
      );
    }
  },
  // The router view is kept alive, so refresh every time the page is shown.
  activated() {
    this.fetchQRCodes();
  },
  methods: {
    async fetchQRCodes() {
      const { data, err } = await api.get("/api/qrcodes");
      if (err) return;
      this.qrcodes = data;
      this.selected = this.selected.filter(uuid =>
        data.some(qrcode => qrcode.uuid === uuid)
      );
      this.loaded = true;
    },
    async generate() {
      if (this.generating || !this.validCount) return;
      this.generating = true;
      const { data, err } = await api.post("/api/qrcodes", {
        body: JSON.stringify({ count: this.count })
      });
      this.generating = false;
      if (err) return;

      await this.fetchQRCodes();
      this.selected = data.map(({ uuid }) => uuid);
      this.filter = "unused";
    },
    toggleAllVisible(event) {
      const visible = this.visibleCodes.map(({ uuid }) => uuid);
      const others = this.selected.filter(uuid => !visible.includes(uuid));
      this.selected = event.target.checked ? [...others, ...visible] : others;
    },
    async print(qrcodes) {
      // Keeps the QR library out of the main bundle.
      const { qrPayload, qrSvgDataUrl } = await import("@/utils/qr-svg");
      this.printTiles = qrcodes.map(({ uuid }) => ({
        uuid,
        src: qrSvgDataUrl(qrPayload(uuid))
      }));
    },
    closePrint() {
      this.printTiles = [];
    },
    openPrintDialog() {
      window.print();
    },
    async showOnMap(qrspot) {
      const store = useQRSpotStore();
      await this.$router.push("/");

      // The map and its markers load after the first visit to the map page.
      const select = () => {
        const marker = store.markers.find(({ id }) => id === qrspot.id);
        if (!store.map || !marker) return false;
        store.select(marker);
        return true;
      };
      if (select()) return;
      const stop = watch(
        () => [store.map, store.markers],
        () => select() && stop()
      );
      setTimeout(stop, 10 * 1000);
    },
    shortCode(uuid) {
      return uuid.slice(0, 8);
    },
    formatDate(date) {
      if (!date) return "";
      return new Date(date).toLocaleDateString(i18n.locale.value);
    }
  }
});
</script>

<style lang="scss">
.admin {
  z-index: 1;
  flex: 1;
  width: 100%;
  overflow-x: hidden;
  overflow-y: auto;
  background-color: $secondary-color;
}

.admin__manage {
  max-width: 800px;
  padding: 1rem 1rem 3rem;
  margin: auto;
}

.admin__title {
  margin: 0.5rem 0;
}

.admin__summary {
  margin: 0 0 1.5rem;
  color: $grey-200;
}

.admin__generate,
.admin__actions,
.admin__filters {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  align-items: center;
  justify-content: center;
  margin-bottom: 1rem;
}

.admin__count {
  box-sizing: border-box;
  width: 5rem;
  padding: 0.6rem 0.5rem;
  text-align: center;
  border: 1px solid $control-border;
  border-radius: 0.2rem;
}

.admin__button {
  padding: 0.75rem 1rem;
  font: inherit;
  color: $white;
  text-transform: uppercase;
  cursor: pointer;
  background: $grey-800;
  border: none;
  border-radius: 0.2rem;

  &:disabled {
    color: $grey-400;
    cursor: default;
    opacity: 0.6;
  }
}

.admin__button--primary {
  background: $dark-brand-color;
}

.admin__filter {
  padding: 0.4rem 1rem;
  font: inherit;
  color: $grey-200;
  cursor: pointer;
  background: none;
  border: 1px solid $grey-400;
  border-radius: 1rem;

  &.active {
    color: $primary-color;
    background: $text-color;
    border-color: $text-color;
  }
}

.admin__empty {
  margin-top: 2rem;
  color: $grey-200;
}

.admin__table {
  width: 100%;
  text-align: left;
  border-collapse: collapse;

  tbody tr:nth-child(odd) {
    background-color: rgba(255, 255, 255, 0.1);
  }

  th,
  td {
    padding: 0.5rem;
    vertical-align: middle;
  }

  input[type="checkbox"] {
    width: 1.25rem;
    height: 1.25rem;
    margin: 0;
    vertical-align: middle;
  }
}

.admin__cell--check {
  width: 1.25rem;
}

.admin__cell--action {
  width: 2.75rem;
  text-align: right;
}

.admin__code {
  font-size: 1rem;
}

.admin__date {
  font-size: 0.8rem;
  color: $grey-200;
}

.admin__spot {
  margin-bottom: 0.2rem;
  overflow-wrap: anywhere;
}

.admin__badge {
  display: inline-block;
  padding: 0.1rem 0.5rem;
  margin-right: 0.25rem;
  font-size: 0.8rem;
  white-space: nowrap;
  background: $grey-800;
  border-radius: 1rem;
}

.admin__badge--active {
  background: $success;
}

.admin__badge--inactive {
  background: $danger;
}

.admin__badge--missing {
  background: $warning;
}

.admin__icon-button {
  width: 2.75rem;
  height: 2.75rem;
  font-size: 1.25rem;
  color: $light-brand-color;
  cursor: pointer;
  background: none;
  border: none;
}

.admin-print__toolbar {
  position: sticky;
  top: 0;
  z-index: 1;
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  align-items: center;
  justify-content: space-between;
  padding: 0.75rem 1rem;
  background: $secondary-color;
  box-shadow: $shadow-color;
}

.admin-print__sheet {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  max-width: 800px;
  margin: 1rem auto 3rem;
  color: $black;
  background: $white;
}

.admin-print__tile {
  padding: 6%;
  border: 1px dashed $grey-400;
  break-inside: avoid;
}

.admin-print__qr {
  position: relative;
}

.admin-print__image {
  display: block;
  width: 100%;
}

.admin-print__logo {
  position: absolute;
  top: 50%;
  left: 50%;
  box-sizing: border-box;
  width: 24%;
  padding: 1.5%;
  background: $white;
  border-radius: 50%;
  transform: translate(-50%, -50%);
}

.admin-print__label {
  font-family: monospace;
  font-size: 0.8rem;
}

@page {
  margin: 10mm;
}

@media print {
  // The app shell is a fixed, non-scrolling flex column: let the sheet flow
  // over as many pages as it needs. Only applies while the sheet is shown.
  html:has(.admin-print),
  html:has(.admin-print) body {
    width: auto;
    height: auto;
    overflow: visible;
    background: $white;
  }

  html:has(.admin-print) {
    #app {
      position: static;
      display: block;
      background: $white;
    }

    // index.html and App.vue both have an #app element, one inside the other.
    #app > :not(.admin):not(#app),
    .snackbar-container,
    .admin-print__toolbar {
      display: none !important;
    }

    .admin {
      overflow: visible;
      background: $white;
    }

    .admin-print__sheet {
      max-width: none;
      margin: 0;
    }

    .admin-print__label {
      font-size: 9pt;
    }
  }
}
</style>
