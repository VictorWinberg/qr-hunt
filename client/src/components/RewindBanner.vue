<template>
  <TopBanner
    v-if="visible"
    icon="fa-backward"
    :text="$t('rewind.banner', { year })"
    :action="$t('rewind.open')"
    @open="open"
    @close="dismiss"
  />
</template>

<script>
import { defineComponent } from "vue";
import { mapState } from "pinia";
import { useUserStore } from "@/store/store-user";
import { isRewindSeason, rewindYear } from "@/utils/rewind";
import TopBanner from "./TopBanner.vue";

export default defineComponent({
  name: "RewindBanner",
  components: { TopBanner },
  data() {
    const year = rewindYear();
    return {
      year,
      // Dismissed per edition, and never on top of the intro tour
      hidden:
        !isRewindSeason() ||
        localStorage.getItem("rewindBanner") === String(year) ||
        new URLSearchParams(window.location.search).has("intro")
    };
  },
  computed: {
    ...mapState(useUserStore, ["isAuthenticated"]),
    visible() {
      return this.isAuthenticated && !this.hidden;
    }
  },
  methods: {
    dismiss() {
      this.hidden = true;
      localStorage.setItem("rewindBanner", String(this.year));
    },
    open() {
      this.dismiss();
      this.$router.push(`/rewind/${this.year}`);
    }
  }
});
</script>
