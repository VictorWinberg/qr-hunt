<template>
  <div>
    <h2 class="leaderboard__title">
      {{ $t("leaderboard.title") }}
    </h2>
    <div class="leaderboard__nav">
      <h3 class="leaderboard__period" @click="togglePeriod">
        <span v-if="period == 'total'">
          {{ $t("leaderboard.total") }}
        </span>
        <span v-else>
          {{ $tm("common.month-names")[month - 1] }} {{ year }}
        </span>
      </h3>
      <a :class="['nav--left', first ? 'disabled' : '']" @click="nav(-1)">
        <i class="fas fa-caret-left"></i>
      </a>
      <a :class="['nav--right', last ? 'disabled' : '']" @click="nav(1)">
        <i class="fas fa-caret-right"></i>
      </a>
    </div>
    <table v-if="leaderboard && leaderboard.length" class="leaderboard__table">
      <tr>
        <th>{{ $t("leaderboard.table-rank") }}</th>
        <th></th>
        <th>{{ $t("leaderboard.table-user") }}</th>
        <th align="right">{{ $t("leaderboard.table-distance") }}</th>
        <th align="right">{{ $t("leaderboard.table-score") }}</th>
      </tr>
      <router-link
        v-for="user in leaderboard"
        v-slot="{ navigate }"
        :key="user.id"
        :to="`/users/${user.id}`"
        custom
      >
        <tr role="link" @click="navigate">
          <td>{{ user.rank }}</td>
          <td :style="{ width: 0, padding: 0 }">
            <div
              class="user__photo"
              :style="{ backgroundImage: `url(${user.photo})` }"
            ></div>
          </td>
          <td class="leaderboard__user">
            <div class="leaderboard__user-inner">
              <span class="leaderboard__name">
                {{ user.name || user.username }}
              </span>
              <span
                v-if="user.streak > 2"
                class="leaderboard__streak"
                role="img"
                :title="$t('leaderboard.streak', { count: user.streak })"
                :aria-label="$t('leaderboard.streak', { count: user.streak })"
              >
                <span aria-hidden="true">🔥</span>
                <span class="leaderboard__streak__count">{{
                  user.streak
                }}</span>
              </span>
            </div>
          </td>
          <td align="right">{{ (user.dist / 1000).toFixed(1) }}</td>
          <td align="right">{{ user.score }}</td>
        </tr>
      </router-link>
    </table>

    <h4 v-else-if="leaderboard">
      {{ emptyLeaderboard($tm("leaderboard.empty-alternative-texts")) }}
    </h4>
  </div>
</template>

<script>
import { defineComponent } from "vue";
import { mapState, mapActions } from "pinia";
import { useUserStore } from "@/store/store-user";
import { EVENT_TYPE } from "@/constants";
import { api } from "@/utils/api";
import EventBus from "@/plugins/event-bus";
import { now } from "@/plugins/dayjs";

export default defineComponent({
  data() {
    return {
      date: now().startOf("month"),
      period: "month"
    };
  },
  computed: {
    ...mapState(useUserStore, ["leaderboard"]),
    month() {
      if (this.period !== "month") return;
      return this.date.format("M");
    },
    year() {
      if (this.period !== "year" && now().isSame(this.date, "year")) return;
      return this.date.format("YYYY");
    },
    first() {
      return this.date.subtract(1, this.period).isBefore("2021");
    },
    last() {
      return this.date.add(1, this.period).isAfter(now());
    }
  },
  created() {
    this.fetchLeaderboard();
    EventBus.$on(EVENT_TYPE.API_REQUEST_UPDATE, this.fetchLeaderboard);
  },
  beforeUnmount() {
    EventBus.$off(EVENT_TYPE.API_REQUEST_UPDATE, this.fetchLeaderboard);
  },
  methods: {
    ...mapActions(useUserStore, ["setLeaderboard"]),
    async fetchLeaderboard() {
      const from = this.date.format("YYYY-MM-DD");
      const to = this.date.add(1, this.period).format("YYYY-MM-DD");

      const leaderboard = await api.get(`/api/leaderboard/${from}/${to}`);
      if (!leaderboard.err) this.setLeaderboard(leaderboard.data);
    },
    nav(dir) {
      this.setLeaderboard(null);
      this.date = this.date.add(dir, this.period);
      this.fetchLeaderboard();
    },
    togglePeriod() {
      this.setLeaderboard(null);
      const nextPeriod = { month: "year", year: "total", total: "month" };
      this.period = nextPeriod[this.period];
      this.date = now().startOf(this.period);
      this.fetchLeaderboard();
    },
    emptyLeaderboard(texts) {
      return texts[Math.floor(Math.random() * texts.length)];
    }
  }
});
</script>

<style lang="scss">
.leaderboard__nav {
  position: relative;

  a {
    position: absolute;
    top: 0;
    padding: 0.2rem 1rem;
    background: $dark-brand-color;
    border-radius: 0.2rem;

    &.nav--left {
      left: 0;
    }

    &.nav--right {
      right: 0;
    }

    &.disabled {
      color: $grey-400;
      background: $grey-800;
    }
  }
}

.leaderboard__period {
  display: inline-block;
  text-decoration: underline;
}

.leaderboard__table {
  min-width: 100%;
  max-width: 800px;
  margin: auto;
  border-collapse: collapse;

  tr {
    text-align: left;
  }

  tr:nth-child(even) {
    background-color: rgba(255, 255, 255, 0.2);
  }

  th,
  td {
    padding: 0.5rem;
  }
}

// The name cell takes the space that is left and truncates, so the streak,
// distance and score never wrap or get pushed out at mobile width.
.leaderboard__user {
  width: 100%;
  max-width: 0;
}

.leaderboard__user-inner {
  display: flex;
  gap: 0.35rem;
  align-items: center;
}

.leaderboard__name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.leaderboard__streak {
  display: inline-flex;
  flex: none;
  gap: 0.15rem;
  align-items: center;
  font-size: 0.85em;
  line-height: 1;
  white-space: nowrap;
}

.leaderboard__streak__count {
  font-family: Syne, sans-serif;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.user__photo {
  width: 32px;
  height: 32px;
  background-color: $grey-200;
  background-position: center;
  background-size: cover;
  border-radius: 50%;
}
</style>
