<template>
  <div class="radio-button-list" role="group">
    <BaseButton
      v-for="(option, index) in options"
      :key="option"
      :text="option"
      :active="index === currentIndex"
      @click="selectOption(index)"
    />
  </div>
</template>

<script>
import BaseButton from '@/components/atoms/BaseButton.vue';

export default {
  name: 'RadioButtonList',

  components: {
    BaseButton,
  },

  props: {
    options: {
      type: Array,
      default: () => [],
    },

    selectedIndex: {
      type: Number,
      default: 0,
    },
  },

  emits: ['change'],

  data() {
    return {
      currentIndex: this.selectedIndex,
    };
  },

  watch: {
    selectedIndex(newIndex) {
      this.currentIndex = newIndex;
    },
  },

  methods: {
    selectOption(index) {
      if (index === this.currentIndex) return;

      this.currentIndex = index;
      this.$emit('change', {
        selectedIndex: index,
        value: this.options[index],
      });
    },
  },
};
</script>

<style scoped>
.radio-button-list {
  display: flex;
  flex-direction: row;
  align-items: stretch;
  justify-content: center;
  gap: 6px;

  width: 100%;
  min-width: 0;
}

.radio-button-list :deep(.base-button) {
  flex: 1 1 0;
  min-width: 0;
}

.radio-button-list :deep(.output-button) {
  width: 100%;
  padding: 7px 5px;
  font-size: 0.85rem;
}
</style>
