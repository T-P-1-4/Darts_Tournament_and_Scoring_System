<template>
  <BaseButton
    v-if="visible"
    text="Switch Player ↔"
    @click="$emit('switch-click')"
  />
</template>

<script>
import BaseButton from '../atoms/BaseButton.vue';

export default {
  name: "SwitchPlayerButton",

  components: {
    BaseButton
  },

  props: {
    visible: {
      type: Boolean,
      default: false
    }
  },

  emits: ["switch-click"]
};
</script>

<style scoped>
</style>