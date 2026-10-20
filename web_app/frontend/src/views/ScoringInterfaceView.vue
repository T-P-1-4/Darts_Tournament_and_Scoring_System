<template>
  <ScoringInterfaceUnit />
  <AppFooter/>
</template>

<script>
// @ is an alias to /src
import ScoringInterfaceUnit from '@/components/templates/ScoringInterfaceUnit.vue';
import AppFooter from '@/components/atoms/AppFooter.vue';
export default {
  name: 'ScoringInterfaceView',
  components: {
    ScoringInterfaceUnit,
    AppFooter
  },

}

</script>

<style scoped>

/* no scrolling */
html, body {
  overflow: hidden;
  height: 100%;
  margin: 0;
  padding: 0;
}
</style>