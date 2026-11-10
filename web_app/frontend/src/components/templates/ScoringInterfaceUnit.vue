<template>
  <ScoreBoard :game-data="data.data.gameData"/>
  <div class="placeholder"></div>
  <ScoringHistory :historyData="data.data.historyData"
  @switch-player-event="handleSwitchPlayer"/>
  <div class="placeholder"></div>

  <ScoringBoards
    :checkable="activePlayerCheckable"
    :visible="showScoringButtons"
    @check-input-event="handleInputEvent"
    @check-rest-event="handleRestEvent"
    @check-undo-event="handleUndoEvent"
    @check-hold-event="handleHoldEvent"
    @mousedown="$event.preventDefault()"
  />
</template>

<script>
// @ is an alias to /src
import ScoreBoard from '@/components/molecules/ScoreBoard.vue';
import ScoringHistory from '../organisms/ScoringHistory.vue';
import ScoringBoards from '../organisms/ScoringBoards.vue';
export default {
  name: 'ScoringInterfaceUnit',
  components: {
    ScoreBoard,
    ScoringHistory,
    ScoringBoards
  },

  props: {
    showScoringButtons: {
      type: Boolean,
      default: true
    },
    data: {
      type: Object,
      default: () => ({
//example data for structure
        data:{
        gameData: {
          gameMode: {
            name: 'BO5 Sets-BO3 Legs-SIDO',
            sets: true
          },
          players: {
            player1: {
              name: 'Dummy1',
              score: 170,
              isActive: true,
              isCheckable: true,
              isBogey: false
            },
            player2: {
              name: 'Dummy2',
              score: 169,
              isActive: false,
              isCheckable: false,
              isBogey: true
            }
          },
          currentStatus: '2:1-0:0'
        },

        historyData: {
          player1History: {
            columns: [
              { key: "score", label: "Score" },
              { key: "points", label: "Punkte" }
            ],

            rows: [
              { id: 1, score: 180, points: 501 },
              { id: 2, score: 140, points: 321 },
              { id: 3, score: 100, points: 181 },
              { id: 4, score: 81, points: 81 },
              { id: 5, score: 60, points: 60 },
              { id: 6, score: 45, points: 45 },
              { id: 7, score: 26, points: 26 },
              { id: 8, score: 100, points: 100 }
            ]
          },

          player2History: {
            columns: [
              { key: "score", label: "Score" },
              { key: "points", label: "Punkte" }
            ],

            rows: [
              { id: 1, score: 100, points: 501 },
              { id: 2, score: 140, points: 401 },
              { id: 3, score: 60, points: 261 },
              { id: 4, score: 180, points: 201 },
              { id: 5, score: 85, points: 21 },
              { id: 6, score: 85, points: 21 },
              { id: 7, score: 85, points: 21 },
              { id: 8, score: 21, points:  0}
            ]
          }
        }
      }
      })

    }
  },

  computed: {
    activePlayerCheckable() {
      const players = this.data?.data?.gameData?.players;

      if (!players) return -1;

      const activePlayer = Object.values(players)
        .find(player => player.isActive);

      if (!activePlayer?.isCheckable) return -1;

      return activePlayer.isCheckable ?? -1;
    }
  },

  methods: {
    handleInputEvent(value){
      this.$emit("check-input-event", value);
    },
    handleRestEvent(value){
      this.$emit("check-rest-event", value);
    },
    handleUndoEvent(value){
      this.$emit("check-undo-event", value);
    },
    handleHoldEvent(value) {
      this.$emit("check-checkout-event", value);
    },
    handleSwitchPlayer(){
      this.$emit("switch-player-event");
    }
  },

  emits: ["check-input-event",
          "check-rest-event", 
          "check-undo-event", 
          "check-checkout-event",
          "switch-player-event"
        ]

  
}

</script>

<style scoped>
.placeholder {
  margin: 0.2rem;
}
</style>