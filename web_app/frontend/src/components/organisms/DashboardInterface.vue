<template>
  <div class="interface">
    <!-- 
    <div class="header">
      <h2>Stats</h2>
      <span class="player-count">Average & Win/Loss</span>
    </div>

    <div class="stats-section">
      <StatsChart :chart-data="data.stats" :columns="['avg', 'avg_9D', 'avg_12D', 'avg_15D', 'avg_18D']"
        :aspect-ratio="1.7" />
    </div>
  -->

    <div class="header">
      <h2>Match History</h2>
    </div>

    <div class="list-scroll">
      <div class="item-box">
        <HistoryItem v-for="match in data.matches" :key="match.matchId" :item="match" :match="true"
          @click="openHistoryItem" />
      </div>

      <div v-if="data.matches.length === 0" class="empty-state">
        No Matches available
      </div>
    </div>

    <div class="header">
      <h2>Tournament History</h2>
    </div>

    <div class="list-scroll">
      <div class="item-box">
        <HistoryItem v-for="tournament in data.tournaments" :key="tournament.tournamentId" :item="tournament"
          :tournament="true" @click="openHistoryItem" />
      </div>

      <div v-if="data.tournaments.length === 0" class="empty-state">
        No Tournaments available
      </div>
    </div>

    <div class="footer">
      <div class="divider"></div>
      <BaseButton text="Host Tournament" :active="true" @click="$emit('create-tournament')" />
    </div>

  </div>
</template>

<script>
import BaseButton from '../atoms/BaseButton.vue';
//import StatsChart from '../molecules/StatsChart.vue';
import HistoryItem from '../molecules/HistoryItem.vue';

export default {
  name: "StatsInterface",

  components: {
    BaseButton,
    //StatsChart,
    HistoryItem
  },

  props: {
    data: {
      type: Array,
      default: () => []
    }
  },

  data() {
    return {
      
    };
  },

  emits: ['create-tournament', 'play', 'history-click'],

  methods: {
    openHistoryItem(payload) {
      this.$emit('history-click', payload);
    }
  }
};
</script>

<style scoped>
.interface {
  display: flex;
  flex-direction: column;

  width: 100%;
  height: 100%;
  min-height: 0;
  min-width: 0;
  box-sizing: border-box;

  border: 1px solid var(--color-primary);
  background: var(--color-surface);
  overflow-y: auto;
  scrollbar-gutter: stable;
}

/* Header */
.header {
  display: flex;
  align-items: center;
  justify-content: space-between;

  flex-shrink: 0;
  padding: 12px 16px;

  background: var(--color-surface-raised);
  border-bottom: 1px solid var(--color-border);
}

.header h2 {
  margin: 0;

  color: var(--color-primary);
  font-size: 1.1rem;
  font-weight: 700;
  letter-spacing: 0.04em;
}

.player-count {
  color: var(--color-text-muted);
  font-size: 0.8rem;
}

.stats-section {
  flex: 0 0 auto;
  padding: 12px 16px;
  min-width: 0;
}

.list-scroll {
  flex: 1 1 0;
  min-height: 80px;
  min-width: 0;

  overflow-x: hidden;
  overflow-y: auto;

  padding: 10px 8px;
  box-sizing: border-box;

  scrollbar-color: var(--color-primary) var(--color-surface);
  scrollbar-width: thin;
}

.item-box {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
}

.empty-state {
  display: flex;
  align-items: center;
  justify-content: center;

  min-height: 100px;

  color: var(--color-text-muted);
  font-size: 0.9rem;
}

.footer {
  display: flex;
  flex-direction: column;
  gap: 12px;

  flex: 0 0 auto;
  padding: 0 16px 12px;

  background: var(--color-surface-raised);
}

.divider {
  border: 0;
  border-top: 1px solid var(--color-border);
  margin-top: 0.5rem;
}
</style>