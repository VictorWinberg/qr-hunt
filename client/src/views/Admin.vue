<template>
  <div class="admin">
    <div v-if="!creating" class="admin__manage">
      <h1>{{ $t("admin.title") }}</h1>
      <p class="admin__muted">
        {{ $t("admin.summary", { total: qrcodes.length, unused, linked }) }}
      </p>

      <button class="admin__button active" @click="startNew">
        <i class="fas fa-plus"></i> {{ $t("admin.new") }}
      </button>

      <p v-if="loaded && !qrcodes.length" class="admin__muted">
        {{ $t("admin.empty") }}
      </p>
      <table v-else-if="loaded" class="admin__table">
        <thead>
          <tr>
            <th>{{ $t("admin.table-code") }}</th>
            <th>{{ $t("admin.table-spot") }}</th>
            <th></th>
          </tr>
        </thead>
        <tbody v-for="[date, codes] in batches" :key="date">
          <tr>
            <th class="admin__muted" colspan="3">
              {{
                $t("admin.batch", { date, count: codes.length }, codes.length)
              }}
            </th>
          </tr>
          <tr v-for="{ uuid, qrspot } in codes" :key="uuid">
            <td>
              <code :title="uuid">{{ uuid.slice(0, 8) }}</code>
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
                class="admin__icon-button"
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

    <!-- New codes are previewed, printed and published on one screen. -->
    <div v-else class="admin-flow">
      <div class="admin-flow__toolbar admin__row">
        <button class="admin__button" @click="cancel">
          {{ $t("admin.cancel") }}
        </button>
        <button
          class="admin__button"
          :disabled="count <= 1"
          aria-label="-"
          @click="count--"
        >
          <i class="fas fa-minus"></i>
        </button>
        <input
          v-model.number="count"
          class="admin__count"
          type="number"
          inputmode="numeric"
          min="1"
          :max="MAX_CODES"
          :aria-label="$t('admin.amount-label')"
        />
        <button
          class="admin__button"
          :disabled="count >= MAX_CODES"
          aria-label="+"
          @click="count++"
        >
          <i class="fas fa-plus"></i>
        </button>
        <button class="admin__button" :disabled="!validCount" @click="print">
          <i class="fas fa-print"></i> {{ $t("admin.print") }}
        </button>
        <button
          class="admin__button active"
          :disabled="publishing || !validCount"
          @click="publish"
        >
          {{ $t("admin.publish", { count: drafts.length }, drafts.length) }}
        </button>
      </div>

      <div class="admin-flow__sheet">
        <div
          v-for="(page, index) in pages"
          :key="index"
          class="admin-flow__page"
        >
          <div v-for="draft in page" :key="draft.uuid" class="admin-flow__tile">
            <div class="admin-flow__qr">
              <img :src="draft.src" :alt="draft.uuid" />
              <img class="admin-flow__logo" src="@/assets/logo.png" alt="" />
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { defineComponent, watch } from "vue";
import { api } from "@/utils/api";
import { useQRSpotStore } from "@/store/store-qr-spot";
import { usePopupStore } from "@/store/store-popup";

const MAX_CODES = 100;
const CODES_PER_PAGE = 48;
// Loaded on demand to keep the QR library out of the main bundle.
let qrSvgDataUrl;

export default defineComponent({
  name: "Admin",
  data() {
    return {
      MAX_CODES,
      qrcodes: [],
      loaded: false,
      creating: false,
      count: 48,
      drafts: [],
      printed: false,
      publishing: false
    };
  },
  computed: {
    // Codes created on the same day, newest day first (the server's order).
    batches() {
      const batches = new Map();
      this.qrcodes.forEach(qrcode => {
        const created = new Date(qrcode.createdAt);
        const date = created.toLocaleDateString(this.$i18n.locale);
        batches.set(date, [...(batches.get(date) || []), qrcode]);
      });
      return [...batches];
    },
    linked() {
      return this.qrcodes.filter(({ qrspot }) => qrspot).length;
    },
    unused() {
      return this.qrcodes.length - this.linked;
    },
    validCount() {
      const { count } = this;
      return Number.isInteger(count) && count >= 1 && count <= MAX_CODES;
    },
    pages() {
      const pages = [];
      for (let i = 0; i < this.drafts.length; i += CODES_PER_PAGE) {
        pages.push(this.drafts.slice(i, i + CODES_PER_PAGE));
      }
      return pages;
    }
  },
  watch: {
    count: "syncDrafts"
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
    states(qrspot) {
      if (!qrspot) return ["unused"];
      const active = qrspot.active ? "active" : "inactive";
      return qrspot.missing ? [active, "missing"] : [active];
    },
    async startNew() {
      ({ qrSvgDataUrl } = await import("@/utils/qr-svg"));
      this.creating = true;
      this.syncDrafts();
    },
    // New codes only exist in the browser until they are published. Changing
    // the amount keeps the codes already shown.
    syncDrafts() {
      if (!this.creating || !this.validCount) return;
      const drafts = this.drafts.slice(0, this.count);
      while (drafts.length < this.count) {
        const uuid = crypto.randomUUID();
        drafts.push({ uuid, src: qrSvgDataUrl(uuid) });
      }
      this.drafts = drafts;
    },
    print() {
      window.print();
      this.printed = true;
    },
    async publish() {
      this.publishing = true;
      const { err } = await api.post("/api/qrcodes", {
        body: JSON.stringify({ uuids: this.drafts.map(({ uuid }) => uuid) })
      });
      this.publishing = false;
      if (err) return;

      this.reset();
      this.fetchQRCodes();
    },
    cancel() {
      if (!this.printed) return this.reset();
      const popup = usePopupStore();
      popup.setPopup({
        title: this.$t("admin.discard-title"),
        subtitle: this.$t("admin.discard-text"),
        options: [
          {
            name: this.$t("admin.discard"),
            type: "danger",
            action: () => {
              popup.setPopup(false);
              this.reset();
            }
          }
        ]
      });
    },
    reset() {
      this.creating = false;
      this.printed = false;
      this.drafts = [];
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

.admin__table {
  width: 100%;
  margin-top: 1rem;
  text-align: left;
  border-collapse: collapse;

  tbody tr:nth-child(even) {
    background-color: rgba(255, 255, 255, 0.1);
  }

  th,
  td {
    padding: 0.5rem;
  }

  code {
    font-size: 1rem;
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

.admin__icon-button {
  width: 2.25rem;
  height: 1.75rem;
  font-size: 1.1rem;
  color: $light-brand-color;
  cursor: pointer;
  background: none;
  border: none;
}

.admin-flow__toolbar {
  position: sticky;
  top: 0;
  z-index: 1;
  padding: 0.5rem 1rem;
  margin: 0;
  background: $secondary-color;
  box-shadow: $shadow-color;
}

// Printed size: a 2.6 cm code centred in a 3 cm white tile, 6 x 8 tiles centred
// on an A4 page, shown at the same size on screen. The dashed outline is a cut
// line and takes no space.
.admin-flow__sheet {
  padding: 1rem 0 3rem;
  overflow-x: auto;
}

.admin-flow__page {
  box-sizing: border-box;
  display: grid;
  grid-template-columns: repeat(6, 3cm);
  align-content: start;
  width: 21cm;
  height: 29.7cm;
  padding: 2.85cm 1.5cm;
  margin: 0 auto 1rem;
  background: $white;
}

.admin-flow__tile {
  width: 2.6cm;
  padding: 0.2cm;
  outline: 0.5px dashed $grey-200;
  outline-offset: -0.25px;
}

.admin-flow__qr {
  position: relative;

  img {
    display: block;
    width: 100%;
  }

  .admin-flow__logo {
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
  size: a4;
  margin: 0;
}

// The app shell is a fixed, non-scrolling flex column: let the sheet flow over
// as many pages as it needs. Only applies while the sheet is shown.
@media print {
  html:has(.admin-flow__sheet) {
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
    .admin-flow__toolbar {
      display: none !important;
    }

    .admin-flow__sheet {
      padding: 0;
    }

    // Auto height so rounding can never spill onto a blank extra page.
    .admin-flow__page {
      height: auto;
      margin: 0;
      break-after: page;

      &:last-child {
        break-after: auto;
      }
    }
  }
}
</style>
