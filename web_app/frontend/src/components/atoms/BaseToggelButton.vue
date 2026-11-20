<template>
  <label class="switch" :class="{ 'has-text': showLabels, 'is-disabled': disabled }">
    <input
      :id="id"
      type="checkbox"
      :checked="modelValue"
      :disabled="disabled"
      @change="onChange"
    />
    <span class="slider"></span>
  </label>
</template>

<script>
export default {
  name: 'BaseToggelButton',
  props: {
    modelValue: {
      type: Boolean,
      default: false
    },
    id: {
      type: String,
      default: undefined
    },
    showLabels: {
      type: Boolean,
      default: false
    },
    disabled: {
      type: Boolean,
      default: false
    }
  },
  emits: ['update:modelValue', 'change'],
  methods: {
    onChange(event) {
      this.$emit('update:modelValue', event.target.checked)
      this.$emit('change', event)
    }
  }
}
</script>

<style scoped>
.switch {
  position: relative;
  display: inline-block;
  width: 54px;
  height: 28px;
  flex-shrink: 0;
  cursor: pointer;
  user-select: none;
}

.switch.has-text {
  width: 74px;
  height: 30px;
}

.switch.is-disabled {
  cursor: not-allowed;
  opacity: 0.6;
}

.switch input {
  opacity: 0;
  width: 0;
  height: 0;
}

.slider {
  position: absolute;
  inset: 0;
  background-color: var(--color-surface-raised);
  border: 1px solid var(--color-border);
  border-radius: 30px;
  transition: background-color 0.25s ease, border-color 0.25s ease;
}

.switch:not(.is-disabled):hover .slider {
  background-color: var(--color-surface-hover);
}

.slider::before {
  content: "";
  position: absolute;
  height: 20px;
  width: 20px;
  left: 3px;
  top: 50%;
  transform: translateY(-50%);
  background-color: var(--color-primary-muted);
  border-radius: 50%;
  transition: transform 0.25s ease, background-color 0.25s ease;
  z-index: 2;
}

.switch.has-text .slider::before {
  left: 4px;
}

.switch.has-text .slider::after {
  content: "OFF";
  color: var(--color-primary-muted);
  font-family: inherit;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.5px;
  position: absolute;
  right: 11px;
  top: 50%;
  transform: translateY(-50%);
  transition: color 0.25s ease;
}

.switch input:checked + .slider {
  background-color: var(--color-primary);
  border-color: var(--color-primary);
}

.switch:not(.is-disabled):hover input:checked + .slider {
  background-color: var(--color-primary-hover);
  border-color: var(--color-primary-hover);
}

.switch input:checked + .slider::before {
  transform: translate(26px, -50%);
  background-color: var(--color-on-primary);
}

.switch.has-text input:checked + .slider::before {
  transform: translate(44px, -50%);
}

.switch.has-text input:checked + .slider::after {
  content: "ON";
  color: var(--color-on-primary);
  left: 13px;
  right: auto;
}

.switch input:focus-visible + .slider {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}
</style>