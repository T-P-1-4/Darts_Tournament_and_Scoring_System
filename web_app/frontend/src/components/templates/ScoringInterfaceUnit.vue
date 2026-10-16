<template>
  <ScoreBoard :game-data="gameData"/>
</template>

<script>
// @ is an alias to /src
import ScoreBoard from '@/components/molecules/ScoreBoard.vue';

export default {
  name: 'ScoringInterfaceUnit',
  components: {
    ScoreBoard
  },

  data() {
    return {
      gameData: {
        gameMode: {
          name: 'BO5 Sets-BO3 Legs-SIDO',
          sets: true
        },
        players: {
          player1: {
            name: 'Alexander',
            score: 170,
            isActive: true,
            isCheckable: true,
            isBogey: false
          },
          player2: {
            name: 'Thomas',
            score: 169,
            isActive: false,
            isCheckable: false,
            isBogey: false
          }
        },
        currentStatus: '2:1-0:0'
      }
    }
  }
}

</script>

<style scoped>
</style>