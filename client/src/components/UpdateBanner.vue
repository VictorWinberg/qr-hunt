<template>
  <!-- Sits on top of the rewind banner -->
  <TopBanner
    v-if="update"
    icon="fa-sync"
    :text="$t('update.title')"
    :action="$t('update.confirm')"
    @open="update()"
    @close="update = null"
  />
</template>

<script>
import { defineComponent } from "vue";
import { update } from "@/registerServiceWorker";
import TopBanner from "./TopBanner.vue";

export default defineComponent({
  name: "UpdateBanner",
  components: { TopBanner },
  setup: () => ({ update })
});
</script>
