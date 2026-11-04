<template>
  <div class="page-layout">

    <div class="content-layout">

      <div class="main-content">
        <LobbyInterface
          :data="lobbyPlayers"
          @play="onPlay"
          @create-game="createGame"
        />
      </div>

      <div class="side-content">
        <DashboardInterface/>
      </div>

    </div>

    <AppFooter />

  </div>
</template>

<script>
import AppFooter from '@/components/atoms/AppFooter.vue';
import DashboardInterface from '@/components/organisms/DashboardInterface.vue';
import LobbyInterface from '@/components/organisms/LobbyInterface.vue';


export default {
  components: {
    LobbyInterface,
    AppFooter,
    DashboardInterface
  },

  data() {
    return {
      lobbyPlayers: [
        {
          displayName: "PlayerOne",
          avg: 24.50,
          playerId: "player-001",
          challangeId: "challenge-001"
        },
        {
          displayName: "DartMaster",
          avg: 18.75,
          playerId: "player-002",
          challangeId: "challenge-002"
        },
        {
          displayName: "Bullseye",
          avg: 32.40,
          playerId: "player-003",
          challangeId: "challenge-003"
        },
         {
          displayName: "PlayerOne",
          avg: 24.50,
          playerId: "player-001",
          challangeId: "challenge-001"
        },
        {
          displayName: "DartMaster",
          avg: 18.75,
          playerId: "player-002",
          challangeId: "challenge-002"
        },
        {
          displayName: "Bullseye",
          avg: 32.40,
          playerId: "player-003",
          challangeId: "challenge-003"
        },
         {
          displayName: "PlayerOne",
          avg: 24.50,
          playerId: "player-001",
          challangeId: "challenge-001"
        },
        {
          displayName: "DartMaster",
          avg: 18.75,
          playerId: "player-002",
          challangeId: "challenge-002"
        },
        {
          displayName: "Bullseye",
          avg: 32.40,
          playerId: "player-003",
          challangeId: "challenge-003"
        },
         {
          displayName: "PlayerOne",
          avg: 24.50,
          playerId: "player-001",
          challangeId: "challenge-001"
        },
        {
          displayName: "DartMaster",
          avg: 18.75,
          playerId: "player-002",
          challangeId: "challenge-002"
        },
        {
          displayName: "Bullseye",
          avg: 32.40,
          playerId: "player-003",
          challangeId: "challenge-003"
        }
      ]
    };
  },

  methods: {
    onPlay(payload) {
      console.log("Start challenge:", payload);
    },

    createGame() {
      console.log("Create new game");
    }
  }
};
</script>


<style scoped>
.page-layout {
    display: flex;
    flex-direction: column;

    width: 100%;
    height: 100%;
    min-height: 0;
    min-width: 0;

    margin: 0 auto;
    box-sizing: border-box;
    overflow: hidden;
}

/* Beide Spalten direkt nebeneinander */
.content-layout {
    display: flex;
    flex-direction: row;
    gap: 0;

    flex: 1 1 0;
    min-height: 0;
    min-width: 0;
    overflow: hidden;
}

/* Linke Spalte */
.main-content {
    display: flex;
    flex-direction: column;

    flex: 1 1 50%;
    width: 50%;
    min-width: 0;
    min-height: 0;
}

.main-content > :deep(.lobby-interface) {
    flex: 1 1 0;
    width: 100%;
    height: 100%;
    min-height: 0;
    min-width: 0;
}

/* Rechte Spalte */
.side-content {
    display: flex;
    flex-direction: column;

    flex: 1 1 50%;
    width: 50%;
    min-width: 0;
    min-height: 0;

    box-sizing: border-box;
    overflow: auto;

    background: var(--color-bg-subtle);
    border-left: 1px solid var(--color-border);
}

/* Footer */
.page-layout > :deep(.app-footer) {
    flex: 0 0 auto;
    width: 100%;
}
</style>


