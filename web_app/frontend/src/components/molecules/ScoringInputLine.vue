<template>
  <div class="text-output">
    <span class="text-output__value">
      {{ value || '\u00A0' }}
    </span>

    <div class="text-output__actions">
      <BaseButton
        text="Undo Last Score"
        @click="$emit('undo')"
      />

      <BaseButton
        text="Rest"
        @click="$emit('rest')"
      />
    </div>
  </div>
</template>

<script>
import BaseButton from '../atoms/BaseButton.vue';

export default {
  name: "ScoringInputLine",

  components: {
    BaseButton
  },

  props: {
    value: {
      type: [String, Number],
      default: ""
    }
  },

  emits: ["rest", "undo"]
};
</script>

<style scoped>
.text-output {
  width: 100%;
  min-width: 0;
  box-sizing: border-box;

  display: flex;
  align-items: center;
  gap: 12px;

  padding: 6px 8px;
  background-color: var(--color-surface-raised);
  border: 1px solid var(--color-border);
  border-radius: 0;
}

.text-output__value {
  flex: 1;
  min-width: 0;
  min-height: 1.4em;

  color: var(--color-text);
  text-align: right;
  font: inherit;
  font-size: larger;
  line-height: 1.4;

  overflow-wrap: anywhere;
  border-bottom: 2px solid var(--color-primary);
}

.text-output__actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;

  flex: 0 1 50%;
  max-width: 50%;
  min-width: 0;
}

.text-output__actions > * {
  flex: 1 1 0;
  min-width: 0;
}
</style>
