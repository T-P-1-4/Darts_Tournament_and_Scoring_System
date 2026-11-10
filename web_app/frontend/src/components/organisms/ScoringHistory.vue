<template>
  <div class="wrapper">
    <SwitchPlayerButton 
    :visible="isHistoryEmpty" 
    @switch-click="handleSwitchClick"/>

    <div
      class="scoring-history"
      :class="{ 'is-empty': isHistoryEmpty }"
    >
      <div ref="historyScroll" class="scoring-history-scroll">
        <div class="scoring-history-grid">

          <div class="scoring-history-side">
            <BaseTable
              :columns="historyData.player1History.columns"
              :rows="historyData.player1History.rows"
              :reverse="true"
            />
          </div>

          <div class="scoring-history-darts">
            <table>
              <thead>
                <tr>
                  <th>Darts</th>
                </tr>
              </thead>

              <tbody>
                <tr
                  v-for="number in historyLength"
                  :key="number"
                >
                  <td>{{ number *3}}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="scoring-history-side">
            <BaseTable
              :columns="historyData.player2History.columns"
              :rows="historyData.player2History.rows"
            />
          </div>

        </div>
      </div>
    </div>
  </div>
</template>

<script>
import BaseTable from '../atoms/BaseTable.vue';
import SwitchPlayerButton from '../molecules/SwitchPlayerButton.vue';

export default {
  name: "ScoringHistory",

  components: {
    BaseTable,
    SwitchPlayerButton
  },

  props: {
    historyData : {
      type: [Object],
      required: true 
    }
  },

  computed: {
    historyLength() {
      return Math.max(
        this.historyData.player1History.rows.length,
        this.historyData.player2History.rows.length
      );
    },

    isHistoryEmpty() {
      return (
        this.historyData.player1History.rows.length === 0 &&
        this.historyData.player2History.rows.length === 0
      );
    }
  },

  mounted() {
    this.$nextTick(() => {
      this.scrollToBottom();
    });
  },

  updated() {
    this.$nextTick(() => {
      this.scrollToBottom();
    });
  },

  methods: {
    scrollToBottom() {
      const container = this.$refs.historyScroll;

      if (container) {
        container.scrollTop = container.scrollHeight;
      }
    },

    handleSwitchClick(){
      this.$emit('switch-player-event');
      console.log("SwitchPlayer Event");
    }
  },

  emits: ["switch-player-event"]
};

</script>

<style scoped>
.scoring-history {
  width: 100%;
  min-height: 160px;
  min-width: 0;
  border: 1px solid var(--color-primary);
  background: var(--color-surface);
  margin-top: 0.4rem;
  margin-bottom: 0.4rem;
}

.scoring-history-scroll {
  max-height: 160px;
  overflow-x: hidden;
  overflow-y: auto;
  scrollbar-color: var(--color-primary) var(--color-surface);
  scrollbar-width: thin;
}

.scoring-history-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: start;
  width: 100%;
}

.scoring-history .scoring-history-side :deep(table) {
  width: 100%;
  table-layout: fixed;
  border-collapse: collapse;
}

.scoring-history-darts table {
  width: 100%;
  border-collapse: collapse;
}

.scoring-history .scoring-history-side :deep(th),
.scoring-history-darts th {
  position: sticky;
  top: 0;
  z-index: 2;

  box-sizing: border-box;
  height: 44px;
  padding: 0 clamp(2px, 1.5vw, 12px);

  text-align: center;
  vertical-align: middle;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;

  font-size: clamp(1rem, 3.5vw, 2rem);
  font-weight: 700;
  letter-spacing: 0;
  line-height: 1;

  color: var(--color-primary);
  background: var(--color-surface-raised);

  border: 0;
  box-shadow: inset 0 -1px 0 var(--color-primary);
}

.scoring-history .scoring-history-side :deep(td),
.scoring-history-darts td {
  box-sizing: border-box;
  height: 46px;
  padding: 10px clamp(2px, 1.5vw, 12px);

  text-align: center;
  vertical-align: middle;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;

  font-size: clamp(1.5rem, 3.5vw, 3rem);
  font-weight: 700;
  letter-spacing: 0;

  border: 0;
}

.scoring-history-side:first-child {
  border-left: 1px solid var(--color-primary);
}

.scoring-history-side:last-child {
  border-right: 1px solid var(--color-primary);
}

.scoring-history-darts {
  border-left: 1px solid var(--color-primary);
  border-right: 1px solid var(--color-primary);
}

.scoring-history-side :deep(tbody tr:nth-child(even)),
.scoring-history-darts tbody tr:nth-child(even) {
  background: var(--color-surface-raised);
}

.scoring-history-side {
  min-width: 0;
}

.scoring-history-side :deep(.base-table) {
  width: 100%;
  min-width: 0;
  overflow: visible;
  border: 0;
}

.scoring-history.is-empty {
  min-height: 0;
  height: 124px;
}

.scoring-history.is-empty .scoring-history-scroll {
  max-height: 80px;
}

.wrapper {
  width: 100%;
  max-width: 600px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
}

</style>
