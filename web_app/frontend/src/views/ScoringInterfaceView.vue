<template>
  <LoadingOverlay
    :visible="showOverlay"
    :loading="false"
    :checkout="true"
    :checkoutPossibilities="checkoutPossibilities"
    text="How many Darts Used?"
    @checkout="handleCheckoutEvent"
  />

  <div class="wrapper">
    <p v-if="status === 'loading'">load Game …</p>
    <p v-else-if="status === 'error'">Error: {{ error }}</p>

    <ScoringInterfaceUnit
      v-else-if="status === 'ready'"
      :data="interfaceData"
      @check-input-event="handleSubmit"
      @check-rest-event="handleRestEvent"
      @check-undo-event="handleUndoEvent"
      @check-checkout-event="handleCheckoutEvent"
      @switch-player-event="handleSwitchPlayerEvent"
    />

    <AppFooter />
  </div>
</template>

<script>
import { ref, onMounted } from 'vue';
import { useRoute } from 'vue-router';

import ScoringInterfaceUnit from '@/components/templates/ScoringInterfaceUnit.vue';
import AppFooter from '@/components/atoms/AppFooter.vue';
import { useGameSession } from '@/controllers/GameController';
import LoadingOverlay from '@/components/molecules/LoadingOverlay.vue';

export default {
  name: 'ScoringInterfaceView',
  components: {
    ScoringInterfaceUnit,
    AppFooter,
    LoadingOverlay
  },

  setup() {
    const route = useRoute();

    // All URI params go to Session, Resolvers use what they need
    const { status, error, interfaceData,
            start, submitThrow, submitRest,
            submitCheckout, undoVisit, switchPlayer 
          } = useGameSession({ ...route.query });

    const showOverlay = ref(false);
    const checkoutPossibilities = ref([1,2,3]);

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
      if (showOverlay.value === true) showOverlay.value = false;
    }

    function handleSwitchPlayerEvent(){
      switchPlayer();
    }

    async function handleSubmit(value) {
      console.log('in handleSubmit', value);

      const players = interfaceData.value.data.gameData.players;

      let currentPlayerHistory = null;
      let currentPlayerCheckout = -1;

      if (players.player1.isActive) {
        currentPlayerHistory =
          interfaceData.value.data.historyData.player1History;
        currentPlayerCheckout = players.player1.isCheckable;
      } else if (players.player2.isActive) {
        currentPlayerHistory =
          interfaceData.value.data.historyData.player2History;
        currentPlayerCheckout = players.player2.isCheckable;
      }

      if (!currentPlayerHistory) return;

      const lastRow = currentPlayerHistory.rows.at(-1);
      console.log("last Row", lastRow);

      if (!lastRow){
        submitThrow(value);
        return;
      } 

      // Check if the entered score finishes the leg.
      console.log(Number(value), Number(lastRow['score']));

      if (Number(value) === Number(lastRow['score'])) {
        console.log('Checkout detected!');
        if (currentPlayerCheckout == 3){
          submitThrow(value); // if checked has to be with 3 darts
          return;
        } else if (currentPlayerCheckout == 2){
          checkoutPossibilities.value = [2,3];
        } else if (currentPlayerCheckout == 1){
          checkoutPossibilities.value = [1,2,3];
        }

        showOverlay.value = true;
        return;
      }

      submitThrow(value);
    }

    return {
      status,
      error,
      interfaceData,
      showOverlay,
      checkoutPossibilities,
      submitThrow,
      handleSubmit,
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