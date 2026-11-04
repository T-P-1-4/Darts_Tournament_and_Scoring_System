<template>
  <div
    class="history-item"
    role="button"
    tabindex="0"
    @click="handleClick"
    @keydown.enter="handleClick"
    @keydown.space.prevent="handleClick"
  >
    
    <div v-if="match" class="match-content">
    <div class="match-player match-player--left">
        <span class="player-name">
        {{ item.p1.name }}
        <span class="player-average">Ø{{ item.p1.avg }}</span>
        </span>
    </div>

    <div class="match-score">
        <template v-if="hasSets">
        <div class="score-sets">
            <span>{{ item.p1.sets }}</span>
            <span class="score-separator">:</span>
            <span>{{ item.p2.sets }}</span>
        </div>

        <div class="score-legs">
            <span>{{ item.p1.legs }}</span>
            <span>:</span>
            <span>{{ item.p2.legs }}</span>
        </div>
        </template>

        <div v-else class="score-legs score-legs--single">
        <span>{{ item.p1.legs }}</span>
        <span>:</span>
        <span>{{ item.p2.legs }}</span>
        </div>
    </div>

    <div class="match-player match-player--right">
        <span class="player-name">
        {{ item.p2.name }}
        <span class="player-average">Ø{{ item.p2.avg }}</span>
        </span>
    </div>
    </div>


    <div v-else-if="tournament" class="tournament-content">
      <div class="tournament-info">
        <span class="tournament-name">{{ item.name }}</span>

        <span v-if="formattedTimestamp" class="tournament-detail">
          {{ formattedTimestamp }}
        </span>

        <span v-if="formattedAddress" class="tournament-detail">
          {{ formattedAddress }}
        </span>
      </div>
    </div>
  </div>
</template>

<script>
export default {
  name: 'HistoryItem',

  props: {
    item: {
      type: Object,
      required: true
    },
    match: {
      type: Boolean,
      default: false
    },
    tournament: {
      type: Boolean,
      default: false
    }
  },

  emits: ['click'],

  computed: {
    hasSets() {
      return Number(this.item.p1.sets) > 1 ||
             Number(this.item.p2.sets) > 1;
    },

    formattedTimestamp() {
      if (!this.item.timestamp) return null;

      const date = new Date(this.item.timestamp);

      if (isNaN(date.getTime())) return null;

      return new Intl.DateTimeFormat('de-DE', {
        dateStyle: 'short',
        timeStyle: 'short'
      }).format(date);
    },

    formattedAddress() {
      const location = this.item.location;
      if (!location) return null;

      const street = [location.street, location.houseNumber]
        .filter(Boolean)
        .join(' ');

      const city = [location.plz, location.city]
        .filter(Boolean)
        .join(' ');

      return [street, city].filter(Boolean).join(', ') || null;
    }
  },

  methods: {
    handleClick() {
      if (!this.match && !this.tournament) return;

      this.$emit('click', {
        type: this.match ? 'match' : 'tournament',
        id: this.match ? this.item.matchId : this.item.tournamentId
      });
    }
  }
};
</script>

<style scoped>
.history-item {
  display: flex;
  align-items: center;

  width: 100%;
  min-height: 72px;
  padding: 10px 12px;

  box-sizing: border-box;
  background: var(--color-surface-raised);
  border: 1px solid var(--color-border);

  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease;
}

.history-item:hover {
  background: var(--color-surface-hover);
  border-color: var(--color-primary);
}

.history-item:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.match-content {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(58px, auto) minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  width: 100%;
  min-width: 0;
}

.match-player {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.match-player--left {
  text-align: left;
}

.match-player--right {
  text-align: right;
}

.player-name {
  color: var(--color-text);
  font-size: 15px;
  font-weight: 700;
  line-height: 1.2;

  /* Namen vollständig anzeigen */
  white-space: normal;
  overflow-wrap: anywhere;
}

.player-average {
  color: var(--color-text-muted);
  font-size: 0.75rem;
}

.match-score {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  min-width: 58px;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.score-sets {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;

  color: var(--color-primary);
  font-size: 1rem;
  font-weight: 800;
}

.score-separator {
  color: var(--color-primary-muted);
  font-weight: 500;
}

.score-legs {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;

  color: var(--color-text-secondary);
  font-size: 0.8rem;
  font-weight: 600;
}

.score-legs--single {
  color: var(--color-primary);
  font-size: 1rem;
  font-weight: 800;
}

.tournament-content {
  display: flex;
  width: 100%;
  min-width: 0;
}

.tournament-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.tournament-name {
  color: var(--color-text);
  font-size: 0.95rem;
  font-weight: 700;
  overflow-wrap: anywhere;
}

.tournament-detail {
  color: var(--color-text-muted);
  font-size: 0.75rem;
}
</style>