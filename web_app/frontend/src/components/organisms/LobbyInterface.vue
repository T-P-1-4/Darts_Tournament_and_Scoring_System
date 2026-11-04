<template>
  <div class="lobby-interface">

    <div class="lobby-header">
      <h2>Account</h2>
    </div>

    <div class= "btn-wrapper"> 
        <BaseButton
            text="Delete Account"
            :danger="true"
        />
        
    </div>
    <div class= "btn-wrapper"> 
        <BaseButton
              text="Export Profile Data"
              :active="false"
        />
    </div>

    <div class= "btn-wrapper"> 
        <BaseButton
            text="Logout"
            :active="true"
        />
    </div>
    

    <div class="lobby-header">
      <h2>Lobby</h2>
      <span class="player-count">{{ data.length }} Challanges</span>
    </div>

    <div class="lobby-list-scroll">
      <div class="lobby-item-box">
        <LobbyItem
          v-for="item in data"
          :key="item.playerId"
          :displayName="item.displayName"
          :average="String(item.avg)"
          @click="handlePlay(item)"
        />
      </div>

      <div v-if="data.length === 0" class="empty-state">
        No Challenges available
      </div>
    </div>

    

    <div class="lobby-footer">
      <div class="divider"></div>
      <BaseButton
        text="Create Game"
        :active="true"
        :to="'/config'"
        @click="$emit('create-game')"
      />
    </div>

  </div>
</template>

<script>
import BaseButton from '../atoms/BaseButton.vue';
import LobbyItem from '../molecules/LobbyItem.vue';

export default {
  name: "LobbyInterface",

  components: {
    BaseButton,
    LobbyItem
  },

  props: {
    data: {
      type: Array,
      default: () => []
    }
  },

  emits: ['create-game', 'play'],

  methods: {
    handlePlay(item) {
      this.$emit('play', {
        playerId: item.playerId,
        challangeId: item.challangeId
      });
    }
  }
};
</script>

<style scoped>
.lobby-interface {
  display: flex;
  flex-direction: column;

  width: 100%;
  height: 100%;
  min-height: 0;
  min-width: 0;
  box-sizing: border-box;

  border: 1px solid var(--color-primary);
  background: var(--color-surface);
}

.lobby-header {
  display: flex;
  align-items: center;
  justify-content: space-between;

  flex-shrink: 0;
  padding: 12px 16px;

  background: var(--color-surface-raised);
  border-bottom: 1px solid var(--color-border);
}

.lobby-header h2 {
  margin: 0;

  color: var(--color-primary);
  font-size: 1.1rem;
  font-weight: 700;
  letter-spacing: 0.04em;
}

.player-count {
  color: var(--color-text-muted);
  font-size: 0.8rem;
}

.lobby-list-scroll {
    flex: 1 1 0;
    min-height: 0;
    min-width: 0;

    overflow-x: hidden;
    overflow-y: auto;

    padding: 10px 8px;
    box-sizing: border-box;

    scrollbar-color: var(--color-primary) var(--color-surface);
    scrollbar-width: thin;
}

.lobby-item-box {
    display: flex;
    flex-direction: column;
    gap: 12px;

    width: 100%;
}

.empty-state {
  display: flex;
  align-items: center;
  justify-content: center;

  min-height: 100px;

  color: var(--color-text-muted);
  font-size: 0.9rem;
}

.lobby-footer {
  display: flex;
  flex-direction: column;
  gap: 12px;

  flex: 0 0 auto;
  padding: 0 16px 12px;

  background: var(--color-surface-raised);
}

.divider {
  border: 0;
  border-top: 1px solid var(--color-border);
  margin-top:  0.5rem;
}

.btn-wrapper {
    padding: 10px;
}
</style>