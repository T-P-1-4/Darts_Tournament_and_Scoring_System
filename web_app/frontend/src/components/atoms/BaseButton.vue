```vue
<template>
  <div class="base-button">
    <button
      type="button"
      class="output-button"
      @click="$emit('click')"
    >
      {{ text }}
    </button>
  </div>
</template>

<script>
export default {
  name: "BaseButton",

  props: {
    text: {
      type: [String, Number],
      default: " "
    }
  },

  emits: ["click"]
}
</script>

<style scoped>
.base-button {
  min-width: 0;
}

.output-button {
  padding: 7px 10px;
  border: 1px solid var(--color-border);
  border-radius: 0;

  background-color: var(--color-surface);
  color: var(--color-text);

  font: inherit;
  font-size: 0.9rem;
  font-weight: 600;

  cursor: pointer;
  -webkit-tap-highlight-color: transparent;

  transition:
    color 150ms ease,
    background-color 150ms ease,
    border-color 150ms ease;
}

@media (hover: hover) and (pointer: fine) {
  .output-button:hover {
    border-color: var(--color-primary);
    color: var(--color-primary);
  }
}

.output-button:active {
  color: var(--color-on-primary);
  background-color: var(--color-primary);
  border-color: var(--color-primary);
}

.output-button:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}
</style>
```