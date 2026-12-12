<template>
  <button
    class="scoring-btn"
    :class="{
      'is-checkable': isCheckable,
      'is-long-text': String(text).length >= 3
    }"
    type="button"
    @pointerdown="startHold"
    @pointerup="cancelHold"
    @pointerleave="cancelHold"
    @pointercancel="cancelHold"
    @click="handleClick"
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
    },
    isCheckable: {
      type: Boolean,
      default: false
    },
    holdEnabled: {
      type: Boolean,
      default: false
    }
  },

  emits: ["score-click", "on-hold"],

  data() {
    return {
      holdTimer: null,
      holdTriggered: false
    };
  },

  beforeUnmount() {
    this.cancelHold();
  },

  methods: {
    startHold() {
      this.holdTriggered = false;

      if (!this.holdEnabled) return;

      this.holdTimer = setTimeout(() => {
        this.holdTriggered = true;
        this.$emit("on-hold", this.text);
      }, 500);
    },

    cancelHold() {
      if (this.holdTimer !== null) {
        clearTimeout(this.holdTimer);
        this.holdTimer = null;
      }
    },

    handleClick() {
      if (this.holdTriggered) {
        this.holdTriggered = false;
        return;
      }

      this.$emit("score-click", this.text);
    }
  }
};
</script>

<style scoped>
.scoring-btn {
  max-width: 100%;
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
  touch-action: manipulation;
  -webkit-user-select: none;
  -moz-user-select: none;
  -ms-user-select: none;
  user-select: none;

  cursor: pointer;
  transition:
    background-color 75ms ease,
    border-color 75ms ease,
    transform 50ms ease;
}

.scoring-btn.is-checkable {
  background-color: color-mix(
    in srgb,
    var(--color-success) 15%,
    transparent
  );
}

.scoring-btn.is-long-text {
  font-size: 1.5rem !important;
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