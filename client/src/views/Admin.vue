<template>
  <div class="admin">
    <div v-if="!step" class="admin__manage">
      <h1>{{ $t("admin.title") }}</h1>
      <p class="admin__muted">
        {{ $t("admin.summary", { total: qrcodes.length, unused, linked }) }}
      </p>

      <button class="admin__button active" @click="step = 1">
        <i class="fas fa-plus"></i> {{ $t("admin.new") }}
      </button>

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
            <th>{{ $t("admin.table-code") }}</th>
            <th>{{ $t("admin.table-spot") }}</th>
            <th></th>
          </tr>
        </thead>
        <tbody v-for="[date, codes] in batches" :key="date">
          <tr>
            <th class="admin__muted" colspan="2">
              {{
                $t("admin.batch", { date, count: codes.length }, codes.length)
              }}
            </th>
            <td class="admin__actions">
              <button
                class="admin__icon-button"
                :title="$t('admin.reprint')"
                :aria-label="$t('admin.reprint')"
                @click="reprint(codes)"
              >
                <i class="fas fa-print"></i>
              </button>
            </td>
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
            <td class="admin__actions">
              <button
                v-if="qrspot && qrspot.active"
                class="admin__icon-button"
                :title="$t('admin.show-on-map')"
                :aria-label="$t('admin.show-on-map')"
                @click="showOnMap(qrspot)"
              >
                <i class="fas fa-map-marker-alt"></i>
              </button>
              <button
                class="admin__icon-button"
                :title="$t('admin.reprint')"
                :aria-label="$t('admin.reprint')"
                @click="reprint([{ uuid }])"
              >
                <i class="fas fa-print"></i>
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- New codes: choose an amount, print them, then publish them.
         Reprinting existing codes only shows the sheet. -->
    <div v-else class="admin-flow">
      <div class="admin-flow__toolbar">
        <ol v-if="!reprinting" class="admin-flow__steps">
          <li
            v-for="(name, index) in ['amount', 'print', 'publish']"
            :key="name"
            :class="{ active: step === index + 1 }"
          >
            {{ $t(`admin.step-${name}`) }}
          </li>
        </ol>
        <div class="admin__row">
          <button class="admin__button" @click="cancel">
            {{ $t("admin.cancel") }}
          </button>
          <button
            v-if="step === 1"
            class="admin__button active"
            :disabled="!validCount"
            @click="createDrafts"
          >
            {{ $t("admin.next") }}
          </button>
          <button
            v-else
            class="admin__button"
            :class="{ active: step === 2 }"
            @click="printDrafts"
          >
            <i class="fas fa-print"></i> {{ $t("admin.print") }}
          </button>
          <button
            v-if="step === 3"
            class="admin__button active"
            :disabled="publishing"
            @click="publish"
          >
            {{ $t("admin.publish", { count: drafts.length }) }}
          </button>
        </div>
      </div>

      <form v-if="step === 1" class="admin__row" @submit.prevent="createDrafts">
        <label for="admin-count">{{ $t("admin.amount-label") }}</label>
        <input
          id="admin-count"
          v-model.number="count"
          class="admin__count"
          type="number"
          inputmode="numeric"
          min="1"
          :max="MAX_CODES"
        />
      </form>
      <div v-else class="admin-flow__sheet">
        <div v-for="draft in drafts" :key="draft.uuid" class="admin-flow__tile">
          <div class="admin-flow__qr">
            <img :src="draft.src" :alt="draft.uuid" />
            <img class="admin-flow__logo" src="@/assets/logo.png" alt="" />
          </div>
          <code>{{ draft.uuid.slice(0, 8) }}</code>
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

export default defineComponent({
  name: "Admin",
  data() {
    return {
      MAX_CODES,
      filter: "all",
      qrcodes: [],
      loaded: false,
      // 0: list, 1: amount, 2: print, 3: publish
      step: 0,
      count: 10,
      drafts: [],
      reprinting: false,
      publishing: false
    };
  },
  computed: {
    visibleCodes() {
      if (this.filter === "all") return this.qrcodes;
      const linked = this.filter === "linked";
      return this.qrcodes.filter(({ qrspot }) => Boolean(qrspot) === linked);
    },
    // Codes created on the same day, newest day first (the server's order).
    batches() {
      const batches = new Map();
      this.visibleCodes.forEach(qrcode => {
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
    states(qrspot) {
      if (!qrspot) return ["unused"];
      const active = qrspot.active ? "active" : "inactive";
      return qrspot.missing ? [active, "missing"] : [active];
    },
    // The codes only exist in the browser until they are published.
    createDrafts() {
      if (!this.validCount) return;
      const drafts = Array.from({ length: this.count }, () => ({
        uuid: crypto.randomUUID()
      }));
      return this.showSheet(drafts);
    },
    reprint(qrcodes) {
      this.reprinting = true;
      return this.showSheet(qrcodes);
    },
    async showSheet(qrcodes) {
      // Keeps the QR library out of the main bundle.
      const { qrSvgDataUrl } = await import("@/utils/qr-svg");
      this.drafts = qrcodes.map(({ uuid }) => ({
        uuid,
        src: qrSvgDataUrl(uuid)
      }));
      this.step = 2;
    },
    printDrafts() {
      window.print();
      if (!this.reprinting) this.step = 3;
    },
    async publish() {
      this.publishing = true;
      const { err } = await api.post("/api/qrcodes", {
        body: JSON.stringify({ uuids: this.drafts.map(({ uuid }) => uuid) })
      });
      this.publishing = false;
      if (err) return;

      this.reset();
      this.filter = "unused";
      this.fetchQRCodes();
    },
    cancel() {
      if (this.step < 3) return this.reset();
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
      this.step = 0;
      this.reprinting = false;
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

.admin__button--small {
  padding: 0.4rem 1rem;
}

.admin__table {
  width: 100%;
  text-align: left;
  border-collapse: collapse;

  tbody tr:nth-child(even) {
    background-color: rgba(255, 255, 255, 0.1);
  }

  th,
  td {
    padding: 0.5rem;
  }

  tbody th {
    padding-top: 1.5rem;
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

.admin__actions {
  text-align: right;
  white-space: nowrap;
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

.admin-flow__toolbar {
  position: sticky;
  top: 0;
  z-index: 1;
  padding: 0.25rem 1rem;
  background: $secondary-color;
  box-shadow: $shadow-color;
}

.admin-flow__steps {
  display: flex;
  gap: 1.5rem;
  justify-content: center;
  padding: 0;
  color: $grey-400;

  .active {
    font-weight: bold;
    color: $text-color;
  }
}

.admin-flow__sheet {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  max-width: 800px;
  margin: 1rem auto 3rem;
  color: $black;
  background: $white;
}

.admin-flow__tile {
  padding: 6%;
  border: 1px dashed $grey-400;
  break-inside: avoid;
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
  margin: 10mm;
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
      max-width: none;
      margin: 0;
    }
  }
}
</style>
