<template>
  <div class="shortcut-board">
    <div
      v-for="(row, index) in shortcutRows"
      :key="index"
      class="button-row"
    >
      <ScoringButton
        v-for="shortcut in row"
        :key="shortcut"
        :text="shortcut"
        @score-click="handleScoreClick"
        @mousedown="$event.preventDefault()"
      />
    </div>
  </div>
</template>

<script>
import ScoringButton from '@/components/atoms/ScoringButton.vue';

export default {
  name: 'ShortcutBoard',

  components: {
    ScoringButton
  },

  emits: ['shortcut-event'],

  data() {
    return {
      shortcuts: [
        '26', '81', '125',
        '41', '85', '140',
        '45', '100', '160',
        '60', '121', '180'
      ]
    };
  },

  computed: {
    shortcutRows() {
      const rows = [];

      for (let i = 0; i < this.shortcuts.length; i += 3) {
        rows.push(this.shortcuts.slice(i, i + 3));
      }

      return rows;
    }
  },

  methods: {
    handleScoreClick(value) {
      this.$emit('shortcut-event', Number(value));
    }
  }
};
</script>

<style scoped>
.button-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;

  max-width: 100%;
  min-width: 0;
  box-sizing: border-box;
}

.button-row + .button-row {
  margin-top: 0px;
}

.button-row :deep(.scoring-btn) {
  max-width: 100%;
  aspect-ratio: 1 / 1;
  min-width: 0;
  box-sizing: border-box;
  font-size: clamp(1rem, 2rem, 3rem);
  font-weight: bold;
}



@media (max-width: 360px) {
  .button-row {
    gap: 5px;
  }

  .button-row + .button-row {
    margin-top: 5px;
  }
}
</style>