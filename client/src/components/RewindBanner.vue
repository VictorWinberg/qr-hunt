<template>
  <div v-if="visible" class="rewind-banner" @click="open">
    <i class="fa fa-backward rewind-banner__icon"></i>
    <span class="rewind-banner__text">
      {{ $t("rewind.banner", { year }) }}
    </span>
    <span class="rewind-banner__open">{{ $t("rewind.open") }}</span>
    <button
      class="rewind-banner__close"
      :aria-label="$t('rewind.close')"
      @click.stop="dismiss"
    >
      <i class="fa fa-times"></i>
    </button>
  </div>
</template>

<script>
import { defineComponent } from "vue";
import { mapState } from "pinia";
import { useUserStore } from "@/store/store-user";
import { now } from "@/plugins/dayjs";
import { isRewindSeason, rewindYear } from "@/utils/rewind";

export default defineComponent({
  name: "RewindBanner",
  data() {
    const date = { year: now().year(), month: now().month() };
    const year = rewindYear(date);
    return {
      year,
      inSeason: isRewindSeason(date),
      dismissed: localStorage.getItem("rewindBanner") === String(year),
      // Don't cover the intro tour
      intro: Boolean(new URLSearchParams(window.location.search).get("intro"))
    };
  },
  computed: {
    ...mapState(useUserStore, ["isAuthenticated"]),
    visible() {
      return (
        this.isAuthenticated && this.inSeason && !this.dismissed && !this.intro
      );
    }
  },
  methods: {
    dismiss() {
      this.dismissed = true;
      localStorage.setItem("rewindBanner", String(this.year));
    },
    open() {
      this.dismiss();
      this.$router.push(`/rewind/${this.year}`);
    }
  }
});
</script>

<style lang="scss">
.rewind-banner {
  position: absolute;
  top: 0.75rem;
  right: 0.75rem;
  left: 0.75rem;
  z-index: 1;
  display: flex;
  gap: 0.75rem;
  align-items: center;
  max-width: 30rem;
  padding: 0.6rem 0.5rem 0.6rem 1rem;
  margin: 0 auto;
  color: $white;
  text-align: left;
  cursor: pointer;
  background: linear-gradient(120deg, $primary-color, $dark-brand-color);
  border-radius: 2rem;
  box-shadow: $shadow-color;
}

.rewind-banner__icon {
  color: $light-brand-color;
}

.rewind-banner__text {
  flex: 1;
}

.rewind-banner__open {
  padding: 0.25rem 0.9rem;
  font-weight: bold;
  color: $primary-color;
  background: $light-brand-color;
  border-radius: 1rem;
}

.rewind-banner__close {
  padding: 0.25rem 0.5rem;
  font-size: 1rem;
  color: inherit;
  cursor: pointer;
  background: none;
  border: 0;
}
</style>
