<template>
  <div class="wrapper">
    <p v-if="status === 'loading'">load Game …</p>
    <p v-else-if="status === 'error'">Error: {{ error }}</p>

    <ScoringInterfaceUnit
      v-else-if="status === 'ready'"
      :data="interfaceData"
      @check-input-event="submitThrow"
      @check-rest-event="handleRestEvent"
      @check-undo-event="handleUndoEvent"
      @check-checkout-event="handleCheckoutEvent"
      @switch-player-event="handleSwitchPlayerEvent"
    />

    <AppFooter />
  </div>
</template>

<script>
import { onMounted } from 'vue';
import { useRoute } from 'vue-router';

import ScoringInterfaceUnit from '@/components/templates/ScoringInterfaceUnit.vue';
import AppFooter from '@/components/atoms/AppFooter.vue';
import { useGameSession } from '@/controllers/GameController';

export default {
  name: 'ScoringInterfaceView',
  components: {
    ScoringInterfaceUnit,
    AppFooter
  },

  setup() {
    const route = useRoute();

    // All URI params go to Session, Resolvers use what they need
    const { status, error, interfaceData,
            start, submitThrow, submitRest,
            submitCheckout, undoVisit, switchPlayer 
          } = useGameSession({ ...route.query });

    onMounted(start);

    function handleRestEvent(value) {
      console.log('Rest:', value);
      submitRest(value);
    }

    function handleUndoEvent() {
      console.log('Undo');
      undoVisit();
    }

    function handleCheckoutEvent(value){
      console.log('Checkout:', value);
      submitCheckout(value);
    }

    function handleSwitchPlayerEvent(){
      switchPlayer();
    }

    return {
      status,
      error,
      interfaceData,
      submitThrow,
      handleRestEvent,
      handleUndoEvent,
      handleCheckoutEvent,
      handleSwitchPlayerEvent
    };
  }
};
</script>

<style scoped>
/* no scrolling */
html, body {
  overflow: hidden;
  height: 100%;
  margin: 0;
  padding: 0;
}

.wrapper {
  width: 100%;
  max-width: 800px;
  margin: 0 auto;
  box-sizing: border-box;
}
</style>