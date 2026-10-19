<template>
  <div ref="board" class="shortcut-board">
    <ScoringButton
      v-for="shortcut in visibleShortcuts"
      :key="shortcut"
      :text="shortcut"
      @score-click="handleScoreClick"
    />
  </div>
</template>

<script>
import ScoringButton from '@/components/atoms/ScoringButton.vue'

export default {
  name: 'ShortcutBoard',

  components: {
    ScoringButton
  },

  data() {
  return {
    shortcuts: [
      '26', '81', '125', '51',
      '41', '85', '140', '54',
      '45', '100', '160', '55',
      '60', '121', '180', '57'
    ],
    maxColumns: 4,
    maxRows: 4,
    columns: 4,
    rows: 4,
    resizeObserver: null
  }
},

methods: {
  handleScoreClick (value) {
    this.$emit("shortcut-event", Number(value));
  }
},

computed: {
  visibleShortcuts() {
    const result = []

    for (let row = 0; row < this.rows; row++) {
      const start = row * this.maxColumns
      
      result.push(...this.shortcuts.slice(start, start + this.columns))
    }

    return result
  }
},

mounted() {
  const gap = 8
  const minButtonWidth = 70

  this.resizeObserver = new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect

    const columns = Math.max(
      1,
      Math.min(this.maxColumns, Math.floor((width + gap) / (minButtonWidth + gap)))
    )

    
    const buttonSize = (width - gap * (columns - 1)) / columns

    const rows = Math.max(
      1,
      Math.min(this.maxRows, Math.floor((height + gap) / (buttonSize + gap)))
    )

    this.columns = columns
    this.rows = rows
  })

  this.resizeObserver.observe(this.$refs.board)
},

  emits: ['shortcut-event']
}
</script>

<style scoped>
.shortcut-board {
  display: grid;
  grid-template-columns: repeat(v-bind(columns), minmax(0, 1fr));
  gap: 8px;
  padding-top: 4px;
  margin-top: 0px;
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
  overflow: hidden;
  align-content: start;
}

.shortcut-board :deep(.scoring-btn) {
  width: 100%;
  aspect-ratio: 1 / 1;
  min-width: 0;
  box-sizing: border-box;
  font-size: clamp(1rem, 2rem, 3rem);
  font-weight: bold;
  margin-top: 0px;
  padding-top: 0px;
}
</style>