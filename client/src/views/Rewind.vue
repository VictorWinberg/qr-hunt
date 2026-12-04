<template>
  <div
    class="rewind"
    :class="card && `rewind--${card.id}`"
    tabindex="0"
    @click="tap"
    @keydown.right="index += 1"
    @keydown.left="index -= 1"
    @keydown.esc="close"
  >
    <div class="rewind__top">
      <span
        v-for="(c, i) in cards"
        :key="c.id"
        class="rewind__segment"
        :class="{ 'rewind__segment--done': i <= index }"
      />
      <button
        class="rewind__close"
        :aria-label="$t('common.close')"
        @click.stop="close"
      >
        <i class="fa fa-times"></i>
      </button>
    </div>

    <div v-if="card" :key="card.id" class="rewind__card">
      <p class="rewind__kicker">{{ card.kicker }}</p>

      <div v-if="card.id === 'months'" class="rewind__months">
        <div
          v-for="(count, i) in rewind.months"
          :key="i"
          class="rewind__month"
          :class="{ 'rewind__month--top': i + 1 === rewind.busiestMonth }"
        >
          {{ count || "" }}
          <span
            class="rewind__month-bar"
            :style="{ height: `${(count / maxMonth) * 100}%` }"
          />
          {{ monthNames[i].charAt(0) }}
        </div>
      </div>

      <div v-if="card.id === 'summary'" class="rewind__grid">
        <div v-for="item in summary" :key="item.label" class="rewind__stat">
          <b>{{ item.value }}</b>
          {{ item.label }}
        </div>
      </div>

      <p v-if="card.value != null" class="rewind__value">{{ card.value }}</p>
      <p v-if="card.label" class="rewind__label">{{ card.label }}</p>
      <p v-for="line in card.lines" :key="line" class="rewind__line">
        {{ line }}
      </p>

      <div v-if="index === cards.length - 1" class="rewind__end" @click.stop>
        <div v-if="otherYears.length" class="rewind__years">
          {{ $t("rewind.other-years") }}
          <router-link v-for="y in otherYears" :key="y" :to="`/rewind/${y}`">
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

    <img v-else class="rewind__spinner" src="@/assets/puff.svg" />
  </div>
</template>

<script>
import { defineComponent } from "vue";
import { api } from "@/utils/api";
import dayjs from "@/plugins/dayjs";
import { rewindYear } from "@/utils/rewind";

// A shorter streak is nothing to brag about: the best day is shown instead
const MIN_STREAK = 3;
// Already local time from the server: format it as it is
const formatDate = date => dayjs(date).format("D MMMM");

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
    monthNames() {
      return this.$tm("common.month-names");
    },
    maxMonth() {
      return Math.max(...this.rewind.months);
    },
    km() {
      const km = this.rewind.distance / 1000;
      return new Intl.NumberFormat(this.$i18n.locale, {
        maximumFractionDigits: km < 100 ? 1 : 0
      }).format(km);
    },
    typeName() {
      return this.$t(`rewind.types.${this.rewind.playerType}.name`);
    },
    // The streak card, or the best day card when the streak is short
    streak() {
      const { longestStreak, busiestDay } = this.rewind;
      const date = formatDate(busiestDay.date);
      return longestStreak >= MIN_STREAK
        ? this.newCard(
            "streak",
            longestStreak,
            this.$t("rewind.busiest-day", { ...busiestDay, date })
          )
        : this.newCard("best-day", busiestDay.count, date);
    },
    cards() {
      const r = this.rewind;
      if (!r) return [];
      const t = this.$t;
      const card = this.newCard;

      if (r.lowActivity) {
        const text = r.shards ? "rewind.low-text" : "rewind.zero-text";
        return [card("low", r.shards, t(text, r))];
      }

      return [
        card("intro", r.year, t("rewind.intro-text")),
        card("shards", r.shards, t("rewind.rank", r)),
        r.favouriteSpot &&
          card(
            "spots",
            r.distinctSpots,
            t("rewind.favourite-spot", r.favouriteSpot)
          ),
        card(
          "months",
          null,
          t("rewind.busiest-month", {
            month: this.monthNames[r.busiestMonth - 1]
          })
        ),
        card(
          "rhythm",
          t(`rewind.day-part.${r.dayPart}`),
          t("rewind.favourite-weekday", {
            weekday: dayjs().isoWeekday(r.busiestWeekday).format("dddd")
          }),
          t("rewind.favourite-hour", {
            hour: `${r.favouriteHour}:00`.padStart(5, "0")
          })
        ),
        this.streak,
        r.distance > 0 && card("distance", this.km, t("rewind.distance-text")),
        (r.spotsCreated || r.collectedByOthers) &&
          card(
            "creator",
            r.collectedByOthers,
            ...(r.spotsCreated
              ? [t("rewind.spots-created", { count: r.spotsCreated })]
              : [])
          ),
        card("type", this.typeName, t(`rewind.types.${r.playerType}.text`)),
        card(
          "summary",
          null,
          t("rewind.first-shard", { date: formatDate(r.firstShard.date) })
        )
      ].filter(Boolean);
    },
    card() {
      return this.cards[this.index];
    },
    summary() {
      const r = this.rewind;
      const t = this.$t;
      return [
        { value: r.shards, label: t("rewind.shards-label") },
        { value: `#${r.rank}`, label: t("rewind.rank-label") },
        { value: r.distinctSpots, label: t("rewind.spots-label") },
        this.streak,
        { value: this.km, label: t("rewind.distance-label") },
        { value: this.typeName, label: t("rewind.type-kicker") }
      ];
    },
    otherYears() {
      return this.rewind.years.filter(year => year !== this.rewind.year);
    }
  },
  watch: {
    "$route.params.year": "fetchRewind",
    index(index) {
      // Stay within the cards
      this.index = Math.max(0, Math.min(index, this.cards.length - 1));
    }
  },
  activated() {
    // The view is kept alive: start over every time it is opened
    this.fetchRewind();
    this.$el.focus();
  },
  methods: {
    // Kicker and label come from the locale keys named after the card id
    newCard(id, value, ...lines) {
      const year = this.rewind.year;
      const soFar = id === "intro" && !this.rewind.isComplete;
      const hasOwnKicker = !["low", "summary"].includes(id);
      const labelKey =
        id === "low" ? "rewind.shards-label" : `rewind.${id}-label`;
      return {
        id,
        value,
        lines,
        kicker: this.$t(hasOwnKicker ? `rewind.${id}-kicker` : "rewind.title", {
          year
        }),
        label: soFar
          ? this.$t("rewind.so-far")
          : this.$te(labelKey, "en") && this.$t(labelKey)
      };
    },
    async fetchRewind() {
      if (this.$route.name !== "Rewind" || this.loading) return;
      this.rewind = null;
      this.index = 0;
      this.loading = true;
      const year = this.$route.params.year || rewindYear();
      const rewind = await api.get(`/api/rewind/${year}`);
      this.loading = false;
      if (rewind.err) return this.close();
      this.rewind = rewind.data;
    },
    tap(event) {
      // The left third goes back, the rest goes forward
      this.index += event.clientX < window.innerWidth / 3 ? -1 : 1;
    },
    close() {
      this.$router.push("/user");
    }
  }
});
</script>

<style lang="scss">
// Card id, gradient from, gradient to
$rewind-backgrounds:
  "shards" $dark-brand-color $warning,
  "creator" $dark-brand-color $warning,
  "spots" #1f3d2b $success,
  "distance" #1f3d2b $success,
  "months" $primary-color $secondary-color,
  "rhythm" #1b2a41 #3a5a80,
  "type" #1b2a41 #3a5a80,
  "streak" $danger $warning,
  "best-day" $danger $warning;

.rewind {
  position: fixed;
  inset: 0;
  z-index: 7; // above the footer, below popups
  display: flex;
  flex-direction: column;
  padding: 1rem;
  color: $white;
  cursor: pointer;
  user-select: none;
  outline: none;
  background: linear-gradient(160deg, $primary-color, $dark-brand-color);

  @each $id, $from, $to in $rewind-backgrounds {
    &--#{$id} {
      background: linear-gradient(160deg, $from, $to);
    }
  }
}

.rewind__top {
  display: flex;
  gap: 4px;
  align-items: center;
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
  padding: 0.5rem 0.5rem 0.5rem 1rem;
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
  font-size: 1.15rem;
  line-height: 1.4;
  animation: rewind-in 400ms ease-out;

  p {
    margin: 0;
  }
}

.rewind__kicker {
  padding-bottom: 1.5rem;
  text-transform: uppercase;
  letter-spacing: 0.15em;
}

.rewind__value,
.rewind__stat b {
  font-family: Syne, Avenir, Helvetica, Arial, sans-serif;
  font-size: min(30vw, 9rem);
  font-weight: bold;
  line-height: 1.1;
  overflow-wrap: anywhere;
}

// Text instead of a number
.rewind--rhythm .rewind__value,
.rewind--type .rewind__value {
  font-size: min(12vw, 3.5rem);
}

.rewind__label {
  font-size: 1.4rem;
}

.rewind__line {
  padding-top: 1.5rem;
  overflow-wrap: anywhere;
}

.rewind__hint {
  padding-top: 3rem;
  font-size: 0.9rem;
  opacity: 0.6;
}

.rewind__months {
  display: flex;
  gap: 4px;
  width: 100%;
  height: 40vh;
  max-height: 16rem;
  font-size: 0.8rem;
}

.rewind__month {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
}

.rewind__month-bar {
  width: 100%;
  min-height: 2px;
  margin: 2px 0;
  background: rgba($white, 0.35);
  border-radius: 3px 3px 0 0;
}

.rewind__month--top .rewind__month-bar {
  background: $light-brand-color;
}

.rewind__grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.75rem;
  width: 100%;
  font-size: 0.85rem;
}

.rewind__stat {
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-height: 5rem;
  padding: 0.75rem 0.5rem;
  background: rgba($black, 0.25);
  border-radius: 8px;

  b {
    font-size: 1.6rem;
  }
}

.rewind__end {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
  align-items: center;
  padding-top: 2rem;
  font-size: 0.9rem;
  cursor: default;

  a {
    padding: 0.25rem 0.75rem;
    color: inherit;
    text-decoration: none;
    border: 1px solid rgba($white, 0.6);
    border-radius: 2rem;
  }

  .rewind__cta {
    padding: 0.75rem 2rem;
    font-size: 1.15rem;
    font-weight: bold;
    color: $primary-color;
    background: $light-brand-color;
    border: 0;
  }
}

.rewind__years {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  align-items: center;
  justify-content: center;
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
}

@media (prefers-reduced-motion: reduce) {
  .rewind__card {
    animation: none;
  }
}
</style>
