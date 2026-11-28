<template>
  <LoadingOverlay
    :visible="showOverlay"
    :loading="false"
    :checkout="true"
    :checkoutPossibilities="checkoutPossibilities"
    text="How many Darts Used?"
    @checkout="handleCheckoutEvent"
  />

   <LoadingOverlay
      :visible="askForCancel"
      text="Do you want to stop this game? The game will not be included in your stats."
      :loading="false"
      :danger="true"
      danger-text="Stop Game"
      @cancel="askForCancel = false"
      @danger="cancelGame"
    />

  <AppHeader
      site-name="Darts Scoring Interface"
      navigation-name="Game Actions"
      :menu-items="visibleMenuItems"
      @menu-click="onMenuClick"
    />

  <div class="wrapper">
    <p v-if="status === 'loading'">load Game …</p>
    <p v-else-if="status === 'error'">Error: {{ error }}</p>

    <ScoringInterfaceUnit
      v-else-if="status === 'ready'"
      :data="interfaceData"
      :show-scoring-buttons="menuItems[0].text === 'Hide Scoring Section'"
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
import { ref, onMounted, watch, onUnmounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import ScoringInterfaceUnit from '@/components/templates/ScoringInterfaceUnit.vue';
import AppFooter from '@/components/atoms/AppFooter.vue';
import { useGameSession } from '@/controllers/GameController';
import LoadingOverlay from '@/components/molecules/LoadingOverlay.vue';
import AppHeader from '@/components/molecules/AppHeader.vue';

export default {
  name: 'ScoringInterfaceView',
  components: {
    ScoringInterfaceUnit,
    AppFooter,
    LoadingOverlay,
    AppHeader
  },

  data() {
    return {
      askForCancel: false,
      menuItems: [
        {
          id: 'hideScoringBoards',
          text: 'Hide Scoring Section',
          active: false,
          action: () => this.toggelScoringButtons(),
        }, 
        {
          id: 'IoT-connect',
          text: 'Connect to E-Dartboard',
          active: true,
          action: () => this.connectToMicrocontroller(),
        }, 
        {
          id: 'cancel',
          text: 'Cancel Game',
          danger: true,
          action: () => this.askForCancelGame(),
        },
                  
      ],
    }
  },

  setup() {
    const route = useRoute();
    const router = useRouter();

    // All URI params go to Session, Resolvers use what they need
    const {
      status, error, interfaceData,
      start, submitThrow, submitRest,
      submitCheckout, undoVisit, switchPlayer,
      cancelled, cancelGame: cancelOnServer, stop
    } = useGameSession({ ...route.query });

    const showOverlay = ref(false);
    const checkoutPossibilities = ref([1, 2, 3]);

    // where the player goes after a cancelled game: tournament games lead back to the board of this device
    const leavePath = () => route.query.mode === 'tournament'
      ? { path: `/tournament/${route.query.tournamentId}/board`, query: { finished: route.query.matchId } }
      : '/dashboard';

    // the opponent cancelled: tell the player, then back to the dashboard
    watch(cancelled, (value) => {
      if (value && !value.byMe) {
        console.log('the opponent cancelled the game');   // or an overlay
        router.push(leavePath());
      }
    });

    onMounted(start);
    onUnmounted(stop);

    function handleRestEvent(value) {
      if (value === "") return;
      console.log('Rest:', value);
      submitRest(value);
    }

    function handleUndoEvent() {
      console.log('Undo');
      undoVisit();
    }

    function handleCheckoutEvent(value){
      console.log('Checkout:', value);
      submitCheckout(Number(value));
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
      cancelOnServer,
      showOverlay,
      checkoutPossibilities,
      submitThrow,
      handleSubmit,
      handleRestEvent,
      handleUndoEvent,
      handleCheckoutEvent,
      handleSwitchPlayerEvent
    };
  },

  computed: {
    visibleMenuItems() {
      return this.$route.query.mode === 'tournament'
        ? this.menuItems.filter((item) => item.id !== 'cancel')
        : this.menuItems;
    }
  },

  methods: {
    toggelScoringButtons(){
      if (this.menuItems[0].text === "Hide Scoring Section"){
        this.menuItems[0].text = "Show Scoring Section";
      }
      else if (this.menuItems[0].text === "Show Scoring Section"){
        this.menuItems[0].text = "Hide Scoring Section";
      }
      console.log("toggel");
    },

    askForCancelGame(){
      this.askForCancel = true;
    },

    async cancelGame() {
      try {
        if (await this.cancelOnServer()) { // true if cancelled
          await this.$router.push('/dashboard');
        }
      } catch (err) {
        console.log('Error while cancelling the game: ', err);
      } finally {
        this.askForCancel = false;
      }
    },

    async connectToMicrocontroller(){
      console.log("add microcontroller");
      // TODO popup for dartboard selection 
      // TODO start WSS 
      // handle inputs
    }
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