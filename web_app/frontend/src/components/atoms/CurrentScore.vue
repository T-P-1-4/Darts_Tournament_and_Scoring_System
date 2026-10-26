<template>
  <div class="current-status">
    <p v-if="sets" class="status-line">
      {{ currentSets }}
    </p>

    <p class="status-line">
      {{ currentLegs }}
    </p>

    <p
    v-for="(line, index) in gameModeLines"
        :key="index"
        class="game-mode"
    >
        {{ line }}
    </p>
  </div>
</template>

<script>
export default {
  name: "CurrentScore",

  props: {
    gameMode: {
      type: String,
      default: ""
    },
    currentStatus: {
      type: String,
      default: "0:0"
    },
    sets: {
      type: Boolean,
      default: false
    }
  },

  computed: {
    parsedStatus() {
      const parts = this.currentStatus.split("-");

      if (parts.length >= 2) {
        return {
          sets: parts[0].trim(),
          legs: parts[1].trim()
        };
      }

      return {
        sets: "",
        legs: this.currentStatus.trim()
      };
    },

    currentSets() {
      return this.parsedStatus.sets;
    },

    currentLegs() {
      return this.parsedStatus.legs;
    },

    gameModeLines() {
        return this.gameMode
            .split("-")
            .map(line => line.trim())
            .filter(Boolean);
        },
  }
};
</script>

<style scoped>
.current-status {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  max-width: 100%;
  max-height: 100%;
  min-width: 100px;
  min-height: 50px;
  overflow: hidden;

  border: 4px solid var(--color-border);
  border-radius: 0px;
  background-color: var(--color-surface-raised);
}

.status-line {
  font-size: clamp(1rem, 5vw, 2.5rem);
  font-weight: bold;
}

.current-status p {
  margin: 0;
  max-width: 100%;
  text-align: center;
  line-height: 1.1;
  color: var(--color-text);
  font-size: 1.3rem;
  line-height: 1.1;
  max-width: 100%;
}

.game-mode {
  font-size: clamp(0.6rem, 1.5vw, 0.9rem);
  overflow-wrap: anywhere;
}
</style>
