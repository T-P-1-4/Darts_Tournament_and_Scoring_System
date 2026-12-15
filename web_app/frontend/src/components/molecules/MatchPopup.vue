<template>
  <div
    v-if="visible"
    class="popup-overlay"
    @click.self="onOverlayClick"
  >
    <div class="popup">
      <div class="popup-header">
        <div v-if="match" class="popup-players">
          <div
            v-for="player in match.header"
            :key="player.participantId"
            class="popup-player"
            :class="{ 'popup-player--winner': player.winner }"
          >
            <span class="popup-player__name">{{ player.name }}</span>
            <span class="popup-player__score">{{ player.score }}</span>
          </div>
        </div>
        <h2 v-else>Match Details</h2>

        <button v-if="!boardMode" class="close-button" @click="closePopup">
          &times;
        </button>
      </div>

      <div class="popup-content">
        <p v-if="loading" class="popup-status">Loading match...</p>

        <div v-else-if="!match" class="popup-status">
          <p>{{ error || 'Match not found.' }}</p>
          <div class="popup-button">
            <BaseButton text="Retry" @click="load" />
          </div>
        </div>

        <template v-else>
          <section
            v-for="section in match.sections"
            :key="section.title"
            class="popup-section"
          >
            <h3>{{ section.title }}</h3>
            <BaseTable :columns="section.columns" :rows="section.rows" />
          </section>

          <section
            v-for="leg in match.legs"
            :key="leg.legNumber"
            class="popup-section"
          >
            <h3>Leg {{ leg.legNumber }}</h3>
            <div class="leg-players">
              <span
                v-for="player in leg.players"
                :key="player.name"
                :class="{ 'leg-players__winner': player.winner }"
              >
                {{ player.name }}
              </span>
            </div>
            <BaseTable :columns="leg.columns" :rows="leg.rows" />
          </section>
        </template>
      </div>

      <div class="popup-footer">
        <span class="popup-mode">{{ match ? match.modeLabel : '' }}</span>

        <div class="popup-button">
          <BaseButton
            v-if="boardMode"
            text="Next Game"
            :active="true"
            @click="$emit('next-game')"
          />
          <BaseButton v-else text="Close" @click="closePopup" />
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import BaseButton from '@/components/atoms/BaseButton.vue';
import BaseTable from '@/components/atoms/BaseTable.vue';
import { InsightController } from '@/controllers/InsightController';

export default {
  name: "MatchPopup",

  components: {
    BaseButton,
    BaseTable
  },

  props: {
    visible: {
      type: Boolean,
      default: false
    },

    matchId: {
      type: [String, Number],
      default: null
    },

    matchData: {
      type: Object,
      default: null
    },

    boardMode: {
      type: Boolean,
      default: false
    }
  },

  emits: ['close', 'next-game'],

  data() {
    return {
      match: null,
      loading: false,
      error: ''
    };
  },

  watch: {
    matchData: {
      immediate: true,
      handler(value) {
        if (value) this.match = value;
      }
    },

    visible: {
      immediate: true,
      handler(isVisible) {
        if (isVisible) this.ensureLoaded();
      }
    },

    matchId() {
      if (this.visible) this.ensureLoaded();
    }
  },

  methods: {
    // the first opening loads the match, after that the cache is used
    ensureLoaded() {
      if (this.matchData) return;
      if (this.matchId === null || this.matchId === undefined) return;
      if (this.match?.matchId !== this.matchId) this.load();
    },

    async load() {
      const id = this.matchId;
      if (id === null || id === undefined) return;

      this.loading = true;
      this.error = '';

      // directly after the game on a board the finished game may need a moment
      const result = await InsightController.loadMatch(id, this.boardMode ? 3 : 0);
      if (id !== this.matchId) return; // another match was selected meanwhile

      this.match = result;
      this.error = result ? '' : InsightController.state.error;
      this.loading = false;
    },

    onOverlayClick() {
      if (!this.boardMode) this.closePopup();
    },

    closePopup() {
      this.$emit('close');
    }
  }
};
</script>

<style scoped>
.popup-overlay {
  position: fixed;
  inset: 0;

  display: flex;
  justify-content: center;
  align-items: center;

  background: rgba(0, 0, 0, 0.7);
  z-index: 1000;
}

.popup {
  display: flex;
  flex-direction: column;

  width: 95%;
  max-width: 900px;
  max-height: 92dvh;

  background: var(--color-surface);
  color: var(--color-text);
  border: 1px solid var(--color-border);

  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.4);
}

.popup-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;

  flex: 0 0 auto;
  padding: 12px 16px;

  background: var(--color-surface-raised);
  border-bottom: 1px solid var(--color-primary);
}

.popup-header h2 {
  margin: 0;
  font-size: 1.1rem;
}

.popup-players {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.popup-player {
  display: flex;
  gap: 20px;

  font-size: 1.15rem;
  font-weight: 700;
}

.popup-player__name {
  min-width: 14ch;
}

.popup-player--winner {
  color: var(--color-primary);
}

.close-button {
  background: transparent;
  border: none;

  color: var(--color-text);
  font-size: 28px;
  line-height: 1;

  cursor: pointer;
}

.popup-content {
  flex: 1 1 auto;
  min-height: 100px;
  overflow-y: auto;

  padding: 4px 16px 16px;
}

.popup-status {
  padding: 24px 0;
  color: var(--color-text-muted, #8A918A);
  text-align: center;
}

.popup-section h3 {
  margin: 18px 0 6px;

  color: var(--color-primary);
  font-size: 1rem;
  font-weight: 700;
}

.leg-players {
  display: flex;
  justify-content: space-between;

  padding: 4px 12px;
  font-weight: 700;
}

.leg-players__winner {
  color: var(--color-primary);
}

.popup-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;

  flex: 0 0 auto;
  padding: 10px 16px;

  background: var(--color-surface-raised);
  border-top: 1px solid var(--color-border);
}

.popup-mode {
  color: var(--color-text-muted, #8A918A);
  font-size: 0.9rem;
}

.popup-button {
  width: 220px;
  max-width: 50%;
}
</style>