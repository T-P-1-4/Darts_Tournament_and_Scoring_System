<template>
  <button 
    class="scoring-btn"
    type="button"
    @click="$emit('score-click', text)"
   >
    {{ text }}
  </button>
</template>

<script>
export default {
  name: "ScoringButton",

  props: {
    text: {
      type: String,
      default: ""
    }
  },

  emits: ["score-click"]
}
</script>

<style scoped>
.scoring-btn {
  width: 100%;
  aspect-ratio: 1 / 1;
  min-width: 0;
  box-sizing: border-box;

  display: flex;
  align-items: center;
  justify-content: center;

  padding: 8px;
  overflow: hidden;
  margin: 5px;

  border: 2px solid var(--color-border);
  background-color: var(--color-surface-raised);
  color: var(--color-text);

  font: inherit;
  font-size: auto;
  font-weight: 700;
  line-height: 1;

  /**delete bluescreen on smartphone touch event */
  -webkit-tap-highlight-color: transparent;
  -webkit-appearance: none;
  appearance: none;

  cursor: pointer;
  transition:
    background-color 75ms ease,
    border-color 75ms ease,
    transform 50ms ease;
}

@media (hover: hover) and (pointer: fine) {
  .scoring-btn:hover {
    border-color: var(--color-primary);
    background-color: var(--color-surface);
  }
}

.scoring-btn:active {
  transform: scale(0.96);
  border-color: var(--color-primary);
  background-color: color-mix(
        in srgb,
        var(--color-primary-active) 50%,
        transparent
    );
}

.scoring-btn:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 3px;
}
</style>