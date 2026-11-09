
<template>
  <div class="number-selector">
    <div class="number-selector__controls">
      <BaseButton
        text="▲"
        :active="true"
        @click="increment"
      />

      <div class="number-selector__value">
        {{ currentValue }}
      </div>

      <BaseButton
        text="▼"
        :active="true"
        @click="decrement"
      />
    </div>

    <p>{{ name }}</p>
  </div>
</template>

<script>
import { defineComponent } from 'vue';
import BaseButton from '@/components/atoms/BaseButton.vue';

export default defineComponent({
  name: 'NumberSelector',

  components: {
    BaseButton,
  },

  props: {
    name: {
      type: String,
      default: '',
    },

    value: {
      type: Number,
      default: 0,
    },

    min: {
      type: Number,
      default: 0,
    },

    max: {
      type: Number,
      default: Infinity,
    },

    step: {
        type: Number,
        defsault:1
    }
  },

  emits: ['change'],

  data() {
    return {
      currentValue: this.value,
    };
  },

  watch: {
    value(newValue) {
      this.currentValue = newValue;
    },
  },

  methods: {
    increment() {
      if (this.currentValue > this.max) return;

      this.currentValue = this.currentValue + this.step;
      this.$emit('change', this.currentValue);
    },

    decrement() {
      if (this.currentValue <= this.min) return;

      this.currentValue = this.currentValue - this.step;
      this.$emit('change', this.currentValue);
    },
  },
});
</script>

<style scoped>
.number-selector {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  width: 100%;
  min-width: 0;
}

.number-selector__controls {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  width: 76px;
}

.number-selector__controls :deep(.base-button) {
  width: 100%;
}

.number-selector__controls :deep(.output-button) {
  width: 100%;
  min-height: 42px;
  padding: 8px;
  font-size: 1rem;
}

.number-selector__value {
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  width: 100%;
  height: 38px;
  padding: 4px;
  border: 1px solid var(--color-border);
  background-color: var(--color-surface);
  color: var(--color-text);
  font-size: 1rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  text-align: center;
  user-select: none;
}


.number-selector p {
  margin: 0;
  text-align: center;
}
</style>
