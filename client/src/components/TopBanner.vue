<template>
  <div class="top-banner" @click="$emit('open')">
    <i class="fa top-banner__icon" :class="icon"></i>
    <span class="top-banner__text">{{ text }}</span>
    <span class="top-banner__open">{{ action }}</span>
    <button
      class="top-banner__close"
      :aria-label="$t('common.close')"
      @click.stop="$emit('close')"
    >
      <i class="fa fa-times"></i>
    </button>
  </div>
</template>

<script>
import { defineComponent } from "vue";

export default defineComponent({
  name: "TopBanner",
  props: {
    icon: { type: String, required: true },
    text: { type: String, required: true },
    action: { type: String, required: true }
  },
  emits: ["open", "close"]
});
</script>

<style lang="scss">
.top-banner {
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

.top-banner__icon {
  color: $light-brand-color;
}

.top-banner__text {
  flex: 1;
}

.top-banner__open {
  padding: 0.25rem 0.9rem;
  font-weight: bold;
  color: $primary-color;
  background: $light-brand-color;
  border-radius: 1rem;
}

.top-banner__close {
  padding: 0.25rem 0.5rem;
  font-size: 1rem;
  color: inherit;
  cursor: pointer;
  background: none;
  border: 0;
}
</style>
