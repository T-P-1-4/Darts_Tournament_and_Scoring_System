<template>
  <div class="interface">

    <div class="header">
      <h2>Stats</h2>
      <span class="player-count">Average & Win/Loss</span>
    </div>

    <div class="stats-section">
      <StatsChart
        :chart-data="stats"
        :columns="['avg', 'avg_9D', 'avg_12D', 'avg_15D', 'avg_18D']"
        :aspect-ratio="1.7"
      />
    </div>

    <div class="header">
      <h2>Match History</h2>
    </div>

    <div class="list-scroll">
      <div class="item-box">
        <HistoryItem
          v-for="match in matches"
          :key="match.matchId"
          :item="match"
          :match="true"
          @click="openHistoryItem"
        />
      </div>

      <div v-if="matches.length === 0" class="empty-state">
        No Matches available
      </div>
    </div>

    <div class="header">
      <h2>Tournament History</h2>
    </div>

    <div class="list-scroll">
      <div class="item-box">
        <HistoryItem
          v-for="tournament in tournaments"
          :key="tournament.tournamentId"
          :item="tournament"
          :tournament="true"
          @click="openHistoryItem"
        />
      </div>

      <div v-if="tournaments.length === 0" class="empty-state">
        No Tournaments available
      </div>
    </div>

    <div class="footer">
      <div class="divider"></div>
      <BaseButton
        text="Host Tournament"
        :active="true"
        @click="$emit('create-game')"
      />
    </div>

  </div>
</template>

<script>
import BaseButton from '../atoms/BaseButton.vue';
import StatsChart from '../molecules/StatsChart.vue';
import HistoryItem from '../molecules/HistoryItem.vue';

export default {
  name: "StatsInterface",

  components: {
    BaseButton,
    StatsChart,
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
      stats: {
        avg: [
          51.4, 46.8, 57.1, 52.0, 54.3,
          62.5, 48.2, 55.7, 43.9, 59.8,
          53.2, 66.1, 49.5, 56.4, 47.3,
          60.2, 52.8, 44.6, 58.9, 54.1
        ],

        avg_9D: [
          60.3, 52.8, 68.4, 55.1, 63.7,
          48.5, 58.2, 72.6, 41.3, 65.8,
          54.2, 61.7, 45.9, 69.3, 51.4,
          57.8, 63.1, 49.2, 74.5, 56.6
        ],

        avg_12D: [
          58.2, 55.4, 64.1, 57.8, 61.5,
          67.3, 52.6, 59.4, 49.8, 63.2,
          60.7, 70.1, 54.3, 62.8, 56.1,
          65.4, 58.9, 51.7, 68.2, 60.5
        ],

        avg_15D: [
          55.6, 50.2, 59.8, 53.4, 57.1,
          64.2, 56.8, 62.5, 47.9, 68.1,
          58.4, 66.7, 52.1, 60.9, 55.3,
          69.4, 54.7, 49.6, 63.8, 57.2
        ],

        avg_18D: [
          53.1, 48.5, 56.2, 51.0, 54.6,
          60.8, 52.3, 58.7, 45.2, 62.4,
          55.9, 64.3, 50.6, 57.1, 52.8,
          61.5, 56.2, 47.4, 59.6, 53.8
        ]
      },

      
matches: [
  {
    matchId: 'match-001',
    p1: { name: 'PlayerOne', sets: 3, legs: 9, avg: 58.42 },
    p2: { name: 'DartMaster', sets: 3, legs: 12, avg: 61.35 }
  },
  {
    matchId: 'match-002',
    p1: { name: 'PlayerOne', sets: 2, legs: 7, avg: 54.81 },
    p2: { name: 'Bullseye', sets: 1, legs: 5, avg: 49.62 }
  },
  {
    matchId: 'match-003',
    p1: { name: 'PlayerOne', sets: 1, legs: 3, avg: 47.93 },
    p2: { name: 'TheDarter', sets: 0, legs: 2, avg: 63.18 }
  },
  {
    matchId: 'match-004',
    p1: { name: 'PlayerOne', sets: 3, legs: 9, avg: 60.25 },
    p2: { name: 'Triple20', sets: 1, legs: 4, avg: 52.74 }
  },
  {
    matchId: 'match-005',
    p1: { name: 'PlayerOne', sets: 2, legs: 8, avg: 56.37 },
    p2: { name: 'CheckoutKing', sets: 1, legs: 6, avg: 53.91 }
  }
],


      tournaments: [
        {
          tournamentId: 'tournament-001',
          name: 'Summer Darts Open',
          timestamp: '2026-10-15T18:00:00',
          location: {
            street: 'Musterstraße',
            houseNumber: '12',
            plz: '30159',
            city: 'Hannover'
          }
        },
        {
          tournamentId: 'tournament-002',
          name: 'Winter Championship',
          timestamp: '2026-09-20T14:30:00',
          location: {
            street: 'Dartallee',
            houseNumber: '5',
            plz: '30449',
            city: 'Hannover'
          }
        }
      ]
    };
  },

  emits: ['create-game', 'play', 'history-click'],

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