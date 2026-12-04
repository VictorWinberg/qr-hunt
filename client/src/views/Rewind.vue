<template>
  <div
    class="rewind"
    :class="`rewind--${card ? card.theme : 'intro'}`"
    tabindex="0"
    @click="tap"
    @keydown.right="next"
    @keydown.left="prev"
    @keydown.esc="close"
  >
    <div class="rewind__top">
      <div class="rewind__progress">
        <span
          v-for="(c, i) in cards"
          :key="c.id"
          class="rewind__segment"
          :class="{ 'rewind__segment--done': i <= index }"
        />
      </div>
      <button
        class="rewind__close"
        :aria-label="$t('rewind.close')"
        @click.stop="close"
      >
        <i class="fa fa-times"></i>
      </button>
    </div>

    <div v-if="card" :key="card.id" class="rewind__card">
      <p class="rewind__kicker">{{ card.kicker }}</p>

      <template v-if="card.id === 'months'">
        <div class="rewind__months">
          <div
            v-for="(count, i) in rewind.months"
            :key="i"
            class="rewind__month"
            :class="{ 'rewind__month--top': i + 1 === rewind.busiestMonth }"
          >
            <span class="rewind__month-count">{{ count || "" }}</span>
            <span
              class="rewind__month-bar"
              :style="{ height: `${monthHeight(count)}%` }"
            />
            <span class="rewind__month-name">{{ monthInitial(i) }}</span>
          </div>
        </div>
      </template>

      <template v-else-if="card.id === 'summary'">
        <div class="rewind__grid">
          <div v-for="item in summary" :key="item.label" class="rewind__stat">
            <span class="rewind__stat-value">{{ item.value }}</span>
            <span class="rewind__stat-label">{{ item.label }}</span>
          </div>
        </div>
      </template>

      <template v-else-if="card.value != null">
        <p class="rewind__value" :class="{ 'rewind__value--text': card.text }">
          {{ card.value }}
        </p>
        <p v-if="card.label" class="rewind__label">{{ card.label }}</p>
      </template>

      <p v-for="line in card.lines" :key="line" class="rewind__line">
        {{ line }}
      </p>

      <div v-if="isLast" class="rewind__end" @click.stop>
        <div v-if="otherYears.length" class="rewind__years">
          <span>{{ $t("rewind.other-years") }}</span>
          <router-link
            v-for="y in otherYears"
            :key="y"
            class="rewind__year"
            :to="`/rewind/${y}`"
          >
            {{ y }}
          </router-link>
        </div>
        <router-link class="rewind__cta" to="/">
          {{ $t("rewind.go-hunting") }}
        </router-link>
      </div>
      <p v-else-if="index === 0" class="rewind__hint">
        {{ $t("rewind.tap-hint") }}
      </p>
    </div>

    <img v-else-if="loading" class="rewind__spinner" src="@/assets/puff.svg" />
  </div>
</template>

<script>
import { defineComponent } from "vue";
import { api } from "@/utils/api";
import dayjs, { now } from "@/plugins/dayjs";
import { formatHour, formatKm, rewindYear } from "@/utils/rewind";

const MIN_STREAK = 3;

export default defineComponent({
  name: "Rewind",
  data() {
    return {
      rewind: null,
      loading: false,
      index: 0
    };
  },
  computed: {
    year() {
      const date = now();
      const fallback = rewindYear({ year: date.year(), month: date.month() });
      return Number(this.$route.params.year) || fallback;
    },
    cards() {
      const r = this.rewind;
      if (!r) return [];
      const t = this.$t;
      const { year } = r;

      if (r.lowActivity) {
        const key = r.shards ? "rewind.low-text" : "rewind.zero-text";
        return [
          {
            id: "low",
            theme: "intro",
            kicker: t("rewind.title", { year }),
            value: r.shards,
            label: t("rewind.shards-label"),
            lines: [t(key, { year })]
          }
        ];
      }

      const cards = [
        {
          id: "intro",
          theme: "intro",
          kicker: t("rewind.intro-kicker"),
          value: year,
          label: r.isComplete ? "" : t("rewind.so-far"),
          lines: [t("rewind.intro-text")]
        },
        {
          id: "shards",
          theme: "gold",
          kicker: t("rewind.shards-kicker"),
          value: r.shards,
          label: t("rewind.shards-label"),
          lines: [t("rewind.rank", { rank: r.rank, players: r.players })]
        }
      ];

      if (r.favouriteSpot) {
        const { title, count } = r.favouriteSpot;
        cards.push({
          id: "spots",
          theme: "green",
          kicker: t("rewind.spots-kicker"),
          value: r.distinctSpots,
          label: t("rewind.spots-label"),
          lines: [t("rewind.favourite-spot", { title, count })]
        });
      }

      cards.push(
        {
          id: "months",
          theme: "dark",
          kicker: t("rewind.months-kicker"),
          lines: [
            t("rewind.busiest-month", {
              month: this.$tm("common.month-names")[r.busiestMonth - 1]
            })
          ]
        },
        {
          id: "rhythm",
          theme: "blue",
          kicker: t("rewind.rhythm-kicker"),
          value: t(`rewind.day-part.${r.dayPart}`),
          text: true,
          lines: [
            t("rewind.favourite-weekday", {
              weekday: dayjs().isoWeekday(r.busiestWeekday).format("dddd")
            }),
            t("rewind.favourite-hour", { hour: formatHour(r.favouriteHour) })
          ]
        },
        // A streak of a day or two is nothing to brag about: show the best day
        r.longestStreak >= MIN_STREAK
          ? {
              id: "streak",
              theme: "red",
              kicker: t("rewind.streak-kicker"),
              value: r.longestStreak,
              label: t("rewind.streak-label"),
              lines: [
                t("rewind.busiest-day", {
                  date: this.formatDate(r.busiestDay.date),
                  count: r.busiestDay.count
                })
              ]
            }
          : {
              id: "streak",
              theme: "red",
              kicker: t("rewind.best-day-kicker"),
              value: r.busiestDay.count,
              label: t("rewind.best-day-label"),
              lines: [this.formatDate(r.busiestDay.date)]
            }
      );

      if (r.distance > 0) {
        cards.push({
          id: "distance",
          theme: "green",
          kicker: t("rewind.distance-kicker"),
          value: this.km,
          label: t("rewind.distance-label"),
          lines: [t("rewind.distance-text")]
        });
      }

      if (r.spotsCreated || r.collectedByOthers) {
        cards.push({
          id: "creator",
          theme: "gold",
          kicker: t("rewind.creator-kicker"),
          value: r.collectedByOthers,
          label: t("rewind.creator-label"),
          lines: r.spotsCreated
            ? [t("rewind.spots-created", { count: r.spotsCreated })]
            : []
        });
      }

      cards.push(
        {
          id: "type",
          theme: "blue",
          kicker: t("rewind.type-kicker"),
          value: t(`rewind.types.${r.playerType}.name`),
          text: true,
          lines: [t(`rewind.types.${r.playerType}.text`)]
        },
        {
          id: "summary",
          theme: "intro",
          kicker: t("rewind.title", { year }),
          lines: [
            t("rewind.first-shard", {
              date: this.formatDate(r.firstShard.date)
            })
          ]
        }
      );

      return cards;
    },
    card() {
      return this.cards[this.index];
    },
    isLast() {
      return this.index === this.cards.length - 1;
    },
    km() {
      return formatKm(this.rewind.distance, this.$i18n.locale);
    },
    summary() {
      const r = this.rewind;
      const t = this.$t;
      return [
        { value: r.shards, label: t("rewind.shards-label") },
        { value: `#${r.rank}`, label: t("rewind.rank-label") },
        { value: r.distinctSpots, label: t("rewind.spots-label") },
        r.longestStreak >= MIN_STREAK
          ? { value: r.longestStreak, label: t("rewind.streak-label") }
          : { value: r.busiestDay.count, label: t("rewind.best-day-label") },
        { value: this.km, label: t("rewind.distance-label") },
        {
          value: t(`rewind.types.${r.playerType}.name`),
          label: t("rewind.type-kicker")
        }
      ];
    },
    otherYears() {
      return this.rewind.years.filter(year => year !== this.rewind.year);
    }
  },
  watch: {
    "$route.params.year": "fetchRewind"
  },
  activated() {
    // The view is kept alive: start over every time it is opened
    this.fetchRewind();
    this.$el.focus?.();
  },
  methods: {
    async fetchRewind() {
      if (this.$route.name !== "Rewind" || this.loading) return;
      this.rewind = null;
      this.index = 0;
      this.loading = true;
      const rewind = await api.get(`/api/rewind/${this.year}`);
      this.loading = false;
      if (rewind.err) return this.close();
      this.rewind = rewind.data;
    },
    tap(event) {
      const isLeft = event.clientX < window.innerWidth / 3;
      return isLeft ? this.prev() : this.next();
    },
    next() {
      if (this.index < this.cards.length - 1) this.index += 1;
    },
    prev() {
      if (this.index > 0) this.index -= 1;
    },
    close() {
      this.$router.push("/user");
    },
    monthHeight(count) {
      const max = Math.max(...this.rewind.months, 1);
      return Math.max((count / max) * 100, 2);
    },
    monthInitial(i) {
      return this.$tm("common.month-names")[i].charAt(0);
    },
    formatDate(date) {
      // Already local time from the server: format it as it is
      return dayjs(date).format("D MMMM");
    }
  }
});
</script>

<style lang="scss">
$rewind-themes: (
  "intro": (
    $primary-color,
    $dark-brand-color
  ),
  "gold": (
    $dark-brand-color,
    $warning
  ),
  "green": (
    #1f3d2b,
    $success
  ),
  "dark": (
    $primary-color,
    $secondary-color
  ),
  "blue": (
    #1b2a41,
    #3a5a80
  ),
  "red": (
    $danger,
    $warning
  )
);

.rewind {
  position: fixed;
  inset: 0;
  z-index: 7; // above the footer, below popups
  display: flex;
  flex-direction: column;
  padding: 1rem;
  padding-top: max(1rem, env(safe-area-inset-top));
  color: $white;
  cursor: pointer;
  user-select: none;
  outline: none;
  transition: background 300ms;

  @each $name, $colors in $rewind-themes {
    &--#{$name} {
      background: linear-gradient(160deg, $colors...);
    }
  }
}

.rewind__top {
  display: flex;
  gap: 1rem;
  align-items: center;
}

.rewind__progress {
  display: flex;
  flex: 1;
  gap: 4px;
}

.rewind__segment {
  flex: 1;
  height: 3px;
  background: rgba($white, 0.3);
  border-radius: 2px;

  &--done {
    background: $white;
  }
}

.rewind__close {
  padding: 0.5rem;
  font-size: 1.5rem;
  color: inherit;
  cursor: pointer;
  background: none;
  border: 0;
}

.rewind__card {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 100%;
  max-width: 30rem;
  margin: 0 auto;
  animation: rewind-in 400ms ease-out;
}

.rewind__kicker {
  margin: 0 0 1.5rem;
  font-size: 1.1rem;
  text-transform: uppercase;
  letter-spacing: 0.15em;
  opacity: 0.85;
}

.rewind__value {
  margin: 0;
  font-family: Syne, Avenir, Helvetica, Arial, sans-serif;
  font-size: min(30vw, 9rem);
  font-weight: bold;
  line-height: 1;

  &--text {
    font-size: min(12vw, 3.5rem);
    line-height: 1.1;
  }
}

.rewind__label {
  margin: 0.5rem 0 0;
  font-size: 1.4rem;
}

.rewind__line {
  margin: 1.5rem 0 0;
  font-size: 1.15rem;
  line-height: 1.4;
  overflow-wrap: anywhere;
  opacity: 0.9;
}

.rewind__hint {
  margin-top: 3rem;
  font-size: 0.9rem;
  opacity: 0.6;
  animation: rewind-pulse 2s infinite;
}

.rewind__months {
  display: flex;
  gap: 4px;
  align-items: flex-end;
  width: 100%;
  height: 40vh;
  max-height: 16rem;
}

.rewind__month {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  height: 100%;
}

.rewind__month-count {
  margin-bottom: 2px;
  font-size: 0.75rem;
}

.rewind__month-bar {
  width: 100%;
  background: rgba($white, 0.35);
  border-radius: 3px 3px 0 0;
  transform-origin: bottom;
  animation: rewind-grow 700ms ease-out;
}

.rewind__month--top .rewind__month-bar {
  background: $light-brand-color;
}

.rewind__month-name {
  margin-top: 4px;
  font-size: 0.8rem;
  opacity: 0.8;
}

.rewind__grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.75rem;
  width: 100%;
}

.rewind__stat {
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-height: 5rem;
  padding: 0.75rem 0.5rem;
  background: rgba($black, 0.25);
  border-radius: 8px;
}

.rewind__stat-value {
  font-family: Syne, Avenir, Helvetica, Arial, sans-serif;
  font-size: 1.6rem;
  font-weight: bold;
  overflow-wrap: anywhere;
}

.rewind__stat-label {
  margin-top: 0.25rem;
  font-size: 0.85rem;
  opacity: 0.8;
}

.rewind__end {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
  align-items: center;
  margin-top: 2rem;
  cursor: default;
}

.rewind__years {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  align-items: center;
  justify-content: center;
  font-size: 0.9rem;
}

.rewind__year {
  padding: 0.25rem 0.75rem;
  color: inherit;
  text-decoration: none;
  border: 1px solid rgba($white, 0.6);
  border-radius: 1rem;
}

.rewind__cta {
  padding: 0.75rem 2rem;
  font-weight: bold;
  color: $primary-color;
  text-decoration: none;
  background: $light-brand-color;
  border-radius: 2rem;
}

.rewind__spinner {
  width: 4rem;
  margin: auto;
}

@keyframes rewind-in {
  from {
    opacity: 0;
    transform: translateY(1.5rem);
  }

  to {
    opacity: 1;
    transform: none;
  }
}

@keyframes rewind-grow {
  from {
    transform: scaleY(0);
  }

  to {
    transform: scaleY(1);
  }
}

@keyframes rewind-pulse {
  50% {
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .rewind__card,
  .rewind__month-bar,
  .rewind__hint {
    animation: none;
  }
}
</style>
