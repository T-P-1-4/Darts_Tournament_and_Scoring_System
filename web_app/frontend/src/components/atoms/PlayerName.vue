<template>
  <div
    class="player-name">
    <p>{{ playerName }}</p>
  </div>
</template>

<script>
export default {
  name: "PlayerName",
  props: {
    playerName: {
        type: String
    }
  }
}
</script>

<style scoped>
.player-name {
  width: 100%;
  max-height: 100%;
  min-width: 0;
  min-height: 50px;
  box-sizing: border-box;
  height: auto;

  border: 4px solid var(--color-border);
  border-radius: 0px;
  border-bottom: 0;
  background-color: var(--color-surface-raised);

  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.player-name p {
  margin: 0;
  width: 100%;
  color: var(--color-text);
  font-size: 6vw; /**TODO scale for other devices or dynamically */
  font-weight: 700;
  line-height: 1;
  text-align: center;
  white-space: nowrap;
}

</style>
