<template>
  <div class="view-wrapper">
    <div
      ref="note"
      class="view-note"
      :class="{
        'view-note--clamped': !noteExpanded,
        'view-note--faded': !noteExpanded && noteOverflows
      }"
    >
      {{ qrSpot.note }}
    </div>
    <div
      v-if="noteOverflows"
      class="view-note__toggle"
      @click="noteExpanded = !noteExpanded"
    >
      {{ $t(noteExpanded ? "qr-spot.see-less" : "qr-spot.see-more") }}
    </div>
    <div
      v-if="qrSpot.hint"
      class="hint-card"
      :class="{ 'show-hint': showHint }"
      @click="flipHint()"
    >
      <div class="hint-card__question">
        {{ $t("qr-spot.view-hint-question") }}
      </div>
      <div class="hint-card__answer">
        <transition name="fade-slow">
          <div v-if="showHint" class="hint-card__answer-text">
            {{ qrSpot.hint }}
          </div>
        </transition>
      </div>
    </div>
    <div v-if="qrSpot.lastVisitedAt" class="last-visited">
      {{ $t("qr-spot.last-visited") }}
      {{ formatRelativeTime(qrSpot.lastVisitedAt) }}
    </div>
    <QRSpotReview
      v-if="reviewable"
      :key="reviewable.id"
      :shard-id="reviewable.id"
    />
    <div v-if="comments.length" class="comments">
      <div v-for="comment in comments" :key="comment.id" class="comment">
        <div class="comment__meta">
          <span class="comment__user">{{ comment.username }}</span>
          {{ formatRelativeTime(comment.createdAt) }}
        </div>
        <div class="comment__text">{{ comment.comment }}</div>
      </div>
    </div>
  </div>
</template>

<script>
import { defineComponent } from "vue";
import { mapState } from "pinia";
import { useQRSpotStore } from "@/store/store-qr-spot";
import dayjs from "@/plugins/dayjs";
import EventBus from "@/plugins/event-bus";
import { api } from "@/utils/api";
import { EVENT_TYPE } from "@/constants";
import QRSpotReview from "./QRSpotReview.vue";

export default defineComponent({
  components: { QRSpotReview },
  data() {
    return {
      showHint: false,
      noteExpanded: false,
      noteOverflows: false,
      comments: [],
      reviewable: null,
      commentsSpotId: null
    };
  },
  computed: {
    ...mapState(useQRSpotStore, ["qrSpot"])
  },
  watch: {
    "qrSpot.note": {
      immediate: true,
      handler() {
        this.noteExpanded = false;
        this.noteOverflows = false;
        this.$nextTick(() => {
          const note = this.$refs.note;
          this.noteOverflows =
            !!note && note.scrollHeight > note.clientHeight + 1;
        });
      }
    },
    "qrSpot.id": {
      immediate: true,
      handler() {
        this.fetchComments();
      }
    }
  },
  created() {
    EventBus.$on(EVENT_TYPE.QR_SPOT_COMMENTS_UPDATE, this.fetchComments);
  },
  beforeUnmount() {
    EventBus.$off(EVENT_TYPE.QR_SPOT_COMMENTS_UPDATE, this.fetchComments);
  },
  methods: {
    async fetchComments() {
      const id = this.qrSpot && this.qrSpot.id;
      if (id !== this.commentsSpotId) {
        this.comments = [];
        this.reviewable = null;
        this.commentsSpotId = id;
      }
      if (!id) return;

      const { data, err } = await api.get(`/api/qrspots/${id}/comments`);
      if (err || !this.qrSpot || this.qrSpot.id !== id) return;
      this.comments = (data && data.comments) || [];
      this.reviewable = (data && data.reviewable) || null;
    },
    flipHint() {
      this.showHint = !this.showHint;
    },
    formatRelativeTime(date) {
      return dayjs(date).fromNow();
    }
  }
});
</script>

<style lang="scss">
.view-wrapper {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-bottom: 2em;
}

.view-note {
  max-width: 100%;
  margin-top: 1em;
  line-height: 1.5;
  overflow-wrap: break-word;
  white-space: pre-line;
}

.view-note--clamped {
  max-height: 8em;
  overflow: hidden;
}

.view-note--faded {
  -webkit-mask-image: linear-gradient(to bottom, black 55%, transparent 100%);
  mask-image: linear-gradient(to bottom, black 55%, transparent 100%);
}

.view-note__toggle {
  margin-top: 0.3em;
  font-size: 0.9em;
  color: gray;
  text-decoration: underline;
  cursor: pointer;
}

.hint-card {
  width: 300px;
  height: 3em;
  margin-top: 1em;
  box-shadow: 0 4px 8px 0 rgba(0, 0, 0, 0.2);
  transform-style: preserve-3d;
  transition: transform 1s;
}

.hint-card.show-hint {
  transform: rotateY(180deg);
}

.hint-card__question,
.hint-card__answer {
  position: absolute;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  backface-visibility: hidden;
}

.hint-card__question {
  color: $text-color;
  background-color: $dark-brand-color;
}

.hint-card__answer {
  color: $dark-brand-color;
  background-color: $primary-color;
  transform: rotateY(180deg);
}

.hint-card__answer-text {
  max-height: 100%;
  overflow: scroll;
}

.comments {
  width: 100%;
  max-width: 500px;
  margin-top: 0.7em;
  text-align: left;
}

.comment {
  margin-top: 0.8em;
}

.comment__meta {
  font-size: 0.8em;
  color: gray;
}

.comment__user {
  margin-right: 0.5em;
  font-weight: bold;
}

.comment__text {
  overflow-wrap: break-word;
  white-space: pre-line;
}

.last-visited {
  margin-top: 1em;
  font-size: 0.9em;
  color: gray;
}
</style>
