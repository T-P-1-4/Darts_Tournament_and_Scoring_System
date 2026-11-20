<template>
  <input
    class="base-input"
    :type="isPassword ? 'password' : type"
    :value="modelValue"
    :min="min"
    :max="max"
    :step="step"
    :placeholder="placeholder"
    :disabled="disabled"
    @input="handleInput"
  />
</template>

<script>
export default {
  name: "BaseInput",

  props: {
    modelValue: {
      type: [String, Number],
      default: ''
    },
    type: {
      type: String,
      default: 'text'
    },
    isPassword: {
      type: Boolean,
      default: false
    },
    min: {
      type: [Number, String],
      default: undefined
    },
    max: {
      type: [Number, String],
      default: undefined
    },
    step: {
      type: [Number, String],
      default: undefined
    },
    placeholder: {
      type: String,
      default: ''
    },
    disabled: {
      type: Boolean,
      default: false
    }
  },

  emits: ['update:modelValue'],

  methods: {
    handleInput(event) {
      const value = event.target.value;

      this.$emit(
        'update:modelValue',
        this.type === 'number' && value !== ''
          ? Number(value)
          : value
      );
    }
  }
}
</script>

<style scoped>
.base-input {
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
  margin: 8px;
  padding: 10px 12px;

  border: 1px solid var(--color-border);
  border-radius: 0;

  background-color: var(--color-surface-raised);
  color: var(--color-text);

  font: inherit;
  line-height: 1.4;

  outline: none;

  transition:
    border-color 150ms ease,
    background-color 150ms ease;
}

.base-input:focus {
  border-color: var(--color-primary);
}

.base-input::placeholder {
  color: var(--color-text-muted, var(--color-border));
  opacity: 1;
}

.base-input:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>