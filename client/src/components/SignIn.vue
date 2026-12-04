<template>
  <transition name="fade">
    <div v-if="status !== 'pending' && !isAuthenticated" class="sign-in">
      <div class="sign-in__inner">
        <h1>{{ $t("common.title") }}</h1>
        <SignInGoogle />
      </div>
    </div>
  </transition>
</template>

<script>
import { defineComponent } from "vue";
import { mapState, mapActions } from "pinia";
import { useUserStore } from "@/store/store-user";
import { EVENT_TYPE } from "@/constants";
import { api } from "@/utils/api";
import EventBus from "@/plugins/event-bus";
import SignInGoogle from "@/components/SignInGoogle.vue";

export default defineComponent({
  components: { SignInGoogle },
  computed: mapState(useUserStore, ["status", "isAuthenticated"]),
  async created() {
    this.fetchUser();
    EventBus.$on(EVENT_TYPE.API_REQUEST_UPDATE, this.fetchUser);
  },
  beforeUnmount() {
    EventBus.$off(EVENT_TYPE.API_REQUEST_UPDATE, this.fetchUser);
  },
  methods: {
    ...mapActions(useUserStore, ["setAuth"]),
    async fetchUser() {
      const user = await api.get("/api/user");
      if (user.err) return;
      this.setAuth(user.data);
    }
  }
});
</script>

<style lang="scss">
.sign-in {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba($secondary-color, 0.8);
}

.sign-in__inner {
  margin-bottom: 40vh;
}
</style>
