<template>
  <div class="base-dropdown">
    <div class="dropdown-wrapper">
      <select
        class="dropdown-select"
        :value="selectedIndex"
        @change="onChange"
      >
        <option
          v-for="(option, index) in options"
          :key="index"
          :value="index"
        >
          {{ option }}
        </option>
      </select>

      <span class="dropdown-arrow" aria-hidden="true">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="m7 10 5 5 5-5" />
        </svg>
      </span>
    </div>
  </div>
</template>

<script>
export default {
  name: 'BaseDropdown',

  props: {
    options: {
      type: Array,
      default: () => [],
    },

    selectedIndex: {
      type: Number,
      default: 0,
    },

    name: {
      type: String,
      default: undefined,
    },
  },

  emits: ['change'],

  methods: {
    onChange(event) {
      this.$emit('change', {name: this.name, selectedIndex:Number(event.target.value)});
    },
  },
};
</script>

<style scoped>
.base-dropdown {
  width: 100%;
  min-width: 0;
  display: flex;
  justify-content: center;
}

.dropdown-wrapper {
  position: relative;
  width: 85%;
  min-width: 0;
}

.dropdown-select {
  display: block;
  width: 100%;
  box-sizing: border-box;
  appearance: none;
  -webkit-appearance: none;

  padding: 9px 36px 9px 12px;
  border: 1px solid var(--color-border);
  border-radius: 0;

  background-color: var(--color-surface);
  color: var(--color-text);

  font: inherit;
  font-size: 0.9rem;
  font-weight: 600;

  cursor: pointer;
  outline: none;
  -webkit-tap-highlight-color: transparent;

  transition:
    color 150ms ease,
    background-color 150ms ease,
    border-color 150ms ease,
    box-shadow 150ms ease;
}

.dropdown-arrow {
  position: absolute;
  top: 50%;
  right: 10px;
  width: 16px;
  height: 16px;
  transform: translateY(-50%);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--color-text);
  pointer-events: none;

  transition:
    color 150ms ease,
    transform 150ms ease;
}

.dropdown-arrow svg {
  display: block;
  width: 100%;
  height: 100%;
}

@media (hover: hover) and (pointer: fine) {
  .dropdown-select:hover {
    border-color: var(--color-primary);
    color: var(--color-primary);
  }

  .dropdown-wrapper:hover .dropdown-arrow {
    color: var(--color-primary);
  }
}

.dropdown-select:focus-visible {
  border-color: var(--color-primary);
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.dropdown-select:active {
  border-color: var(--color-primary);
}

.dropdown-select option {
  background-color: var(--color-surface);
  color: var(--color-text);
  font-weight: 500;
}

.dropdown-select option:checked {
  background-color: var(--color-primary);
  color: var(--color-on-primary);
}
</style>
