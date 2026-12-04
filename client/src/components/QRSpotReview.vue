<template>
  <div class="review">
    <div v-if="!expanded" class="review__collapsed ripple" @click="expand()">
      <i class="far fa-comment"></i>
      {{ $t("qr-spot.review-collapsed") }}
    </div>
    <div v-else class="review__form">
      <div class="review__prompt">{{ $t("qr-spot.review-prompt") }}</div>
      <textarea
        ref="input"
        v-model="comment"
        class="review__input"
        rows="3"
        :maxlength="maxLength"
        :placeholder="$t('qr-spot.review-placeholder')"
      ></textarea>
      <div
        class="review__send ripple"
        :class="{ disabled: !canSend }"
        @click="send()"
      >
        {{ $t("qr-spot.review-send") }}
      </div>
    </div>
  </div>
</template>

<script>
import { defineComponent } from "vue";
import EventBus from "@/plugins/event-bus";
import Snackbar from "@/plugins/snackbar";
import { api } from "@/utils/api";
import { EVENT_TYPE } from "@/constants";

export default defineComponent({
  props: {
    shardId: { type: Number, required: true }
  },
  data() {
    return {
      comment: "",
      expanded: false,
      sending: false,
      maxLength: 63
    };
  },
  computed: {
    canSend() {
      return !this.sending && this.comment.trim().length > 0;
    }
  },
  methods: {
    expand() {
      this.expanded = true;
      this.$nextTick(() => this.$refs.input && this.$refs.input.focus());
    },
    async send() {
      if (!this.canSend) return;

      this.sending = true;
      const { err } = await api.put("/api/qrshards/" + this.shardId, {
        body: JSON.stringify({ comment: this.comment.trim() })
      });
      this.sending = false;
      if (err) return;

      Snackbar.show({ text: this.$t("qr-spot.review-sent") });
      EventBus.$emit(EVENT_TYPE.QR_SPOT_COMMENTS_UPDATE);
    }
  }
});
</script>

<style lang="scss">
.review {
  width: 100%;
  max-width: 500px;
  margin-top: 1.5em;
}

.review__collapsed {
  padding: 0.6em;
  font-size: 0.9em;
  color: gray;
  cursor: pointer;
  border: 1px dashed gray;
}

.review__prompt {
  font-weight: bold;
  text-align: left;
}

.review__input {
  box-sizing: border-box;
  width: 100%;
  padding: 10px;
  margin-top: 0.6em;
  font-family: inherit;
  font-size: 16px;
  resize: vertical;
}

.review__send {
  padding: 10px;
  margin-top: 0.4em;
  color: $white;
  cursor: pointer;
  background-color: $success;

  &.disabled {
    cursor: default;
    background-color: $disabled;
  }
}
</style>
