<template>
  <div class="admin">
    <div v-if="!printTiles.length" class="admin__manage">
      <h1>{{ $t("admin.title") }}</h1>
      <p class="admin__muted">
        {{ $t("admin.summary", { total: qrcodes.length, unused, linked }) }}
      </p>

      <form class="admin__row" @submit.prevent="generate">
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
        <button class="admin__button active" :disabled="!canGenerate">
          <i class="fas fa-plus"></i> {{ $t("admin.generate") }}
        </button>
      </form>

      <div class="admin__row">
        <button class="admin__button" :disabled="!unused" @click="print(true)">
          <i class="fas fa-print"></i>
          {{ $t("admin.print-unused", { count: unused }) }}
        </button>
        <button
          class="admin__button"
          :disabled="!selected.length"
          @click="print(false)"
        >
          <i class="fas fa-print"></i>
          {{ $t("admin.print-selected", { count: selected.length }) }}
        </button>
      </div>

      <div class="admin__row">
        <button
          v-for="option in ['all', 'unused', 'linked']"
          :key="option"
          class="admin__button admin__button--small"
          :class="{ active: filter === option }"
          @click="filter = option"
        >
          {{ $t(`admin.filter-${option}`) }}
        </button>
      </div>

      <p v-if="loaded && !visibleCodes.length" class="admin__muted">
        {{ $t("admin.empty") }}
      </p>
      <table v-else-if="loaded" class="admin__table">
        <thead>
          <tr>
            <th></th>
            <th>{{ $t("admin.table-code") }}</th>
            <th>{{ $t("admin.table-spot") }}</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="{ uuid, createdAt, qrspot } in visibleCodes" :key="uuid">
            <td>
              <input
                v-model="selected"
                type="checkbox"
                :value="uuid"
                :aria-label="uuid.slice(0, 8)"
              />
            </td>
            <td>
              <code :title="uuid">{{ uuid.slice(0, 8) }}</code>
              <div class="admin__muted">
                {{ new Date(createdAt).toLocaleDateString($i18n.locale) }}
              </div>
            </td>
            <td>
              <div v-if="qrspot">{{ qrspot.title }}</div>
              <span
                v-for="state in states(qrspot)"
                :key="state"
                class="admin__badge"
                :class="`admin__badge--${state}`"
              >
                {{ $t(`admin.state-${state}`) }}
              </span>
            </td>
            <td>
              <button
                v-if="qrspot && qrspot.active"
                class="admin__map-button"
                :title="$t('admin.show-on-map')"
                :aria-label="$t('admin.show-on-map')"
                @click="showOnMap(qrspot)"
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
        <button class="admin__button" @click="printTiles = []">
          <i class="fas fa-arrow-left"></i> {{ $t("admin.print-back") }}
        </button>
        <span>{{ $t("admin.print-count", { count: printTiles.length }) }}</span>
        <button class="admin__button active" @click="openPrintDialog">
          <i class="fas fa-print"></i> {{ $t("admin.print") }}
        </button>
      </div>
      <div class="admin-print__sheet">
        <div
          v-for="tile in printTiles"
          :key="tile.uuid"
          class="admin-print__tile"
        >
          <div class="admin-print__qr">
            <img :src="tile.src" :alt="tile.uuid" />
            <img class="admin-print__logo" src="@/assets/logo.png" alt="" />
          </div>
          <code>{{ tile.uuid.slice(0, 8) }}</code>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { defineComponent, watch } from "vue";
import { api } from "@/utils/api";
import { useQRSpotStore } from "@/store/store-qr-spot";

const MAX_GENERATE = 100;

export default defineComponent({
  name: "Admin",
  data() {
    return {
      MAX_GENERATE,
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
    visibleCodes() {
      if (this.filter === "all") return this.qrcodes;
      const linked = this.filter === "linked";
      return this.qrcodes.filter(({ qrspot }) => Boolean(qrspot) === linked);
    },
    linked() {
      return this.qrcodes.filter(({ qrspot }) => qrspot).length;
    },
    unused() {
      return this.qrcodes.length - this.linked;
    },
    canGenerate() {
      const { count, generating } = this;
      return (
        !generating &&
        Number.isInteger(count) &&
        count >= 1 &&
        count <= MAX_GENERATE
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
      this.loaded = true;
    },
    async generate() {
      if (!this.canGenerate) return;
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
    states(qrspot) {
      if (!qrspot) return ["unused"];
      const active = qrspot.active ? "active" : "inactive";
      return qrspot.missing ? [active, "missing"] : [active];
    },
    async print(unused) {
      // Keeps the QR library out of the main bundle.
      const { qrSvgDataUrl } = await import("@/utils/qr-svg");
      this.printTiles = this.qrcodes
        .filter(({ uuid, qrspot }) =>
          unused ? !qrspot : this.selected.includes(uuid)
        )
        .map(({ uuid }) => ({ uuid, src: qrSvgDataUrl(uuid) }));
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
        if (store.map && marker) store.select(marker);
        return Boolean(store.map && marker);
      };
      if (select()) return;
      const stop = watch(
        () => [store.map, store.markers],
        () => select() && stop()
      );
      setTimeout(stop, 10 * 1000);
    }
  }
});
</script>

<style lang="scss">
.admin {
  z-index: 1;
  flex: 1;
  width: 100%;
  overflow: hidden auto;
  background-color: $secondary-color;
}

.admin__manage {
  max-width: 800px;
  padding: 1rem 1rem 3rem;
  margin: auto;
}

.admin__muted {
  font-size: 0.8rem;
  color: $grey-200;
}

.admin__row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  align-items: center;
  justify-content: center;
  margin: 1rem 0;
}

.admin__count {
  box-sizing: border-box;
  width: 5rem;
  padding: 0.6rem 0.5rem;
  text-align: center;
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

  &.active {
    background: $dark-brand-color;
  }

  &:disabled {
    cursor: default;
    opacity: 0.5;
  }
}

.admin__button--small {
  padding: 0.4rem 1rem;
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
  }

  code {
    font-size: 1rem;
  }

  input {
    width: 1.25rem;
    height: 1.25rem;
    margin: 0;
    vertical-align: middle;
  }
}

.admin__badge {
  display: inline-block;
  padding: 0.1rem 0.5rem;
  margin: 0.2rem 0.25rem 0 0;
  font-size: 0.8rem;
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

.admin__map-button {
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

  img {
    display: block;
    width: 100%;
  }

  .admin-print__logo {
    position: absolute;
    top: 38%;
    left: 38%;
    box-sizing: border-box;
    width: 24%;
    padding: 1.5%;
    background: $white;
    border-radius: 50%;
  }
}

@page {
  margin: 10mm;
}

// The app shell is a fixed, non-scrolling flex column: let the sheet flow over
// as many pages as it needs. Only applies while the sheet is shown.
@media print {
  html:has(.admin-print) {
    &,
    body,
    #app,
    .admin {
      position: static;
      display: block;
      width: auto;
      height: auto;
      overflow: visible;
      background: $white;
    }

    // index.html and App.vue both have an #app element, one inside the other.
    #app > :not(.admin):not(#app),
    .snackbar-container,
    .admin-print__toolbar {
      display: none !important;
    }

    .admin-print__sheet {
      max-width: none;
      margin: 0;
    }
  }
}
</style>
