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
      columns: 4,
      resizeObserver: null
    }
  },

  computed: {
    visibleShortcuts() {
      return this.shortcuts.slice(0, this.columns * 4)
    }
  },

  mounted() {
    this.resizeObserver = new ResizeObserver(([entry]) => {
        const width = entry.contentRect.width
        const gap = 8
        const minButtonWidth = 70

        const columns = Math.max(
        1,
        Math.min(4, Math.floor((width + gap) / (minButtonWidth + gap)))
        )

        if (columns !== this.columns) {
        requestAnimationFrame(() => {
            if (columns !== this.columns) {
            this.columns = columns
            }
        })
        }
    })

    this.resizeObserver.observe(this.$refs.board)
    },

    beforeUnmount() {
    this.resizeObserver?.disconnect()
    },

  methods: {
    handleScoreClick(value) {
      if (/[0-9]/.test(value)) {
        this.$emit('number-event', value)
      } else {
        this.$emit('board-event', value)
      }
    }
  },

  emits: ['board-event', 'number-event']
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