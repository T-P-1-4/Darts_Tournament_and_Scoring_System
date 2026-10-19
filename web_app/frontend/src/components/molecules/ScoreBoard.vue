<template>
  <div class="current-leg-container">
    <div class="player">
      <PlayerName :player-name="gameData.players.player1.name" />

      <ScoreNumber
        :score="gameData.players.player1.score"
        :on="gameData.players.player1.isActive"
        :chackable="gameData.players.player1.isCheckable"
        :bogey="gameData.players.player1.isBogey"
      />
    </div>

    <div class="placeholder"></div>

    <div class="current-status-and-game-mode">
      <CurrentScore
        :sets="gameData.gameMode.sets"
        :game-mode="gameData.gameMode.name"
        :current-status="gameData.currentStatus"
      />
    </div>

    <div class="placeholder"></div>

    <div class="player">
      <PlayerName :player-name="gameData.players.player2.name" />

      <ScoreNumber
        :score="gameData.players.player2.score"
        :on="gameData.players.player2.isActive"
        :chackable="gameData.players.player2.isCheckable"
        :bogey="gameData.players.player2.isBogey"
      />
    </div>
  </div>
</template>

<script>
import ScoreNumber from '@/components/atoms/ScoreNumber.vue'
import PlayerName from '@/components/atoms/PlayerName.vue'
import CurrentScore from '@/components/atoms/CurrentScore.vue'

export default {
  name: 'ScoreBoard',

  components: {
    ScoreNumber,
    PlayerName,
    CurrentScore
  },

  props: {
    gameData: {
      type: Object,
      required: true
    }
  }
}
</script>

<style scoped>
.placeholder {
  margin: 0.2rem;
}

.current-leg-container {
  display: flex;
  flex-direction: row;
  gap: 5px;
}

.current-status-and-game-mode {
  display : flex;
}

.player {
  flex: 1;
  min-width: 100px;
  min-height: 150px;

}
</style>