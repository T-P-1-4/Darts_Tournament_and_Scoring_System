<template>
  <div class="page-layout">

    <LoadingOverlay
      :visible="loading"
      text="Data is Loading..."
      :loading="true"
    />

    <LoadingOverlay
      :visible="askForDeletion"
      text="Do you want to delete your Account? Your game data will get anonymised"
      :loading="false"
      :danger="true"
      danger-text="Delete"
      @cancel="askForDeletion = false"
      @danger="deleteAccount"
    />

    <AppHeader
      site-name="Darts Dashboard"
      navigation-name="Account"
      :menu-items="menuItems"
      :syncable="true"
      :sync-action="synchronize"
      @menu-click="onMenuClick"
    />

    <div class="header">
      <h2>Stats</h2>
      <span class="player-count">Average & Win/Loss</span>
    </div>

    <div class="stats-section">
      <StatsChart :chart-data="dashboardData.stats" :columns="['avg', 'avg_9D', 'avg_12D', 'avg_15D', 'avg_18D']"
        :aspect-ratio="3.5" />
    </div>

    <div class="content-layout">

      <div class="main-content">
        <LobbyInterface
          :data="dashboardData.lobbyPlayers"
          @play="onPlay"
        />
      </div>

      <div class="side-content">
        <DashboardInterface :data="dashboardData" @create-tournament="handleTournamentCreation"/>
      </div>

    </div>

  </div>
  <AppFooter />
</template>

<script>
import AppFooter from '@/components/atoms/AppFooter.vue';
import DashboardInterface from '@/components/organisms/DashboardInterface.vue';
import LobbyInterface from '@/components/organisms/LobbyInterface.vue';
import identificationController from '@/controllers/IdentityController';
import { ChallengeController } from '@/controllers/ChallengeController';
import LoadingOverlay from '@/components/molecules/LoadingOverlay.vue';
import StatsChart from '@/components/molecules/StatsChart.vue';
import AppHeader from '@/components/molecules/AppHeader.vue';
import router from '@/router';

export default {
  components: {
    LobbyInterface,
    AppFooter,
    DashboardInterface,
    LoadingOverlay,
    StatsChart,
    AppHeader
  },

  data() {
    return {
      isLoggedIn: false,
      playerId: null,
      roles: [],
      loading: true,
      accepting: false,
      askForDeletion: false,
      dashboardData:{
        
        lobbyPlayers: [
          {
            displayName: "PlayerOne",
            avg: 24.50,
            playerId: "player-001",
            challengeId: "challenge-001",
            gameMode: "BO5 Sets-BO3 Legs-SIDO-501"
          },
          {
            displayName: "DartMaster",
            avg: 18.75,
            playerId: "player-002",
            challengeId: "challenge-002",
            gameMode: "BO1 Sets-BO3 Legs-SIDO-501"
          },
          {
            displayName: "Bullseye",
            avg: 32.40,
            playerId: "player-003",
            challengeId: "challenge-003",
            gameMode: "BO1 Sets-BO3 Legs-SIDO-501"
          },
          {
            displayName: "PlayerOne",
            avg: 24.50,
            playerId: "player-001",
            challengeId: "challenge-001",
            gameMode: "BO1 Sets-BO3 Legs-SIDO-501"
          },
          {
            displayName: "DartMaster",
            avg: 18.75,
            playerId: "player-002",
            challengeId: "challenge-002",
            gameMode: "BO1 Sets-BO3 Legs-SIDO-501"
          },
          {
            displayName: "Bullseye",
            avg: 32.40,
            playerId: "player-003",
            challengeId: "challenge-003",
            gameMode: "BO1 Sets-BO3 Legs-SIDO-501"
          },
          {
            displayName: "PlayerOne",
            avg: 24.50,
            playerId: "player-001",
            challengeId: "challenge-001",
            gameMode: "BO1 Sets-BO3 Legs-SIDO-501"
          },
          {
            displayName: "DartMaster",
            avg: 18.75,
            playerId: "player-002",
            challengeId: "challenge-002",
            gameMode: "BO1 Sets-BO3 Legs-SIDO-501"
          },
          {
            displayName: "Bullseye",
            avg: 32.40,
            playerId: "player-003",
            challengeId: "challenge-003",
            gameMode: "BO1 Sets-BO3 Legs-SIDO-501"
          },
          {
            displayName: "PlayerOne",
            avg: 24.50,
            playerId: "player-001",
            challengeId: "challenge-001",
            gameMode: "BO1 Sets-BO3 Legs-SIDO-501"
          },
          {
            displayName: "DartMaster",
            avg: 18.75,
            playerId: "player-002",
            challengeId: "challenge-002",
            gameMode: "BO1 Sets-BO3 Legs-SIDO-501"
          },
          {
            displayName: "Bullseye",
            avg: 32.40,
            playerId: "player-003",
            challengeId: "challenge-003",
            gameMode: "BO1 Sets-BO3 Legs-SIDO-501"
          }
        ],

        stats: {
        avg: [
          51.4, 46.8, 57.1, 52.0, 54.3,
          62.5, 48.2, 55.7, 43.9, 59.8,
          53.2, 66.1, 49.5, 56.4, 47.3,
          60.2, 52.8, 44.6, 58.9, 54.1
        ],

        avg_9D: [
          60.3, 52.8, 68.4, 55.1, 63.7,
          48.5, 58.2, 72.6, 41.3, 65.8,
          54.2, 61.7, 45.9, 69.3, 51.4,
          57.8, 63.1, 49.2, 74.5, 56.6
        ],

        avg_12D: [
          58.2, 55.4, 64.1, 57.8, 61.5,
          67.3, 52.6, 59.4, 49.8, 63.2,
          60.7, 70.1, 54.3, 62.8, 56.1,
          65.4, 58.9, 51.7, 68.2, 60.5
        ],

        avg_15D: [
          55.6, 50.2, 59.8, 53.4, 57.1,
          64.2, 56.8, 62.5, 47.9, 68.1,
          58.4, 66.7, 52.1, 60.9, 55.3,
          69.4, 54.7, 49.6, 63.8, 57.2
        ],

        avg_18D: [
          53.1, 48.5, 56.2, 51.0, 54.6,
          60.8, 52.3, 58.7, 45.2, 62.4,
          55.9, 64.3, 50.6, 57.1, 52.8,
          61.5, 56.2, 47.4, 59.6, 53.8
        ]
      },

      matches: [
        {
          matchId: 'match-001',
          p1: { name: 'PlayerOne', sets: 3, legs: 9, avg: 58.42 },
          p2: { name: 'DartMaster', sets: 3, legs: 12, avg: 61.35 }
        },
        {
          matchId: 'match-002',
          p1: { name: 'PlayerOne', sets: 2, legs: 7, avg: 54.81 },
          p2: { name: 'Bullseye', sets: 1, legs: 5, avg: 49.62 }
        },
        {
          matchId: 'match-003',
          p1: { name: 'PlayerOne', sets: 1, legs: 3, avg: 47.93 },
          p2: { name: 'TheDarter', sets: 0, legs: 2, avg: 63.18 }
        },
        {
          matchId: 'match-004',
          p1: { name: 'PlayerOne', sets: 3, legs: 9, avg: 60.25 },
          p2: { name: 'Triple20', sets: 1, legs: 4, avg: 52.74 }
        },
        {
          matchId: 'match-005',
          p1: { name: 'PlayerOne', sets: 2, legs: 8, avg: 56.37 },
          p2: { name: 'CheckoutKing', sets: 1, legs: 6, avg: 53.91 }
        }
      ],

      tournaments: [
        {
          tournamentId: 'tournament-001',
          name: 'Summer Darts Open',
          timestamp: '2026-10-15T18:00:00',
          location: {
            street: 'Musterstraße',
            houseNumber: '12',
            plz: '30159',
            city: 'Hannover'
          }
        },
        {
          tournamentId: 'tournament-002',
          name: 'Winter Championship',
          timestamp: '2026-09-20T14:30:00',
          location: {
            street: 'Dartallee',
            houseNumber: '5',
            plz: '30449',
            city: 'Hannover'
          }
        }
      ]
      },

      menuItems: [
        {
          id: 'logout',
          text: 'Logout',
          active: true,
          action: () => this.logout(),
        },
        {
          id: 'export',
          text: 'Daten exportieren',
          action: () => this.exportData(),
        },
        {
          id: 'deleteAccount',
          text: 'Delete Account',
          danger: true,
          action: () => this.askForDeleteAccount(),
        },
        
      ],
    };
  },

  
  async mounted() {
    try {
      
      // get current
      const session = await identificationController.getSession();

      /* for development no need to return to login
      if (!session.loggedIn) {
        this.$router.push('/login');
        return;
      }
        */

      this.isLoggedIn = true;
      this.playerId = session.playerId;
      this.roles = session.roles;

      // get dashboard data, update data object
      await this.synchronize();

    } catch (error) {
      console.error('Dashboard initialization failed:', error);
    } finally {
      this.loading = false;
    }
  },

  methods: {
    async onPlay({ challengeId }) {
      if (this.accepting) return;           // double click
      this.accepting = true;
      console.log('Start challenge:', challengeId);

      try {
        const matchId = await ChallengeController.accept(challengeId);

        if (matchId) {
          await this.$router.push({ path: '/game', query: { mode: 'online', matchId } });
        } else {
          // somebody was faster or the challenge is cancelled -> refresh the lobby
          console.log('accept failed:', ChallengeController.state.error);
          ChallengeController.loadOpen().then((players) => {
            this.dashboardData.lobbyPlayers = players;
          });
        }
      } finally {
        this.accepting = false;
      }
    },

    handleTournamentCreation(){
      this.$router.push('/tournament/create');
    },

    async synchronize() {
      // Hier deine Synchronisierung implementieren
      await new Promise(resolve => setTimeout(resolve, 2000));

      console.log("in syncronize")
      // get lobby data (parrallel request), update data object
      //this.dashboardData.lobbyPlayers = await ChallengeController.loadOpen(); //TODO later parrallel requests to backend

      // this.dashboardData = await playerController.getDashboardData();
    },

    onMenuClick(item) {
      console.log('Menüaktion:', item.id);
    },

    exportData() {
      console.log('Start data Export'); //TODO add worker connection
    },

    async logout() {
      console.log('Logout'); 
      await identificationController.logout();
      router.push("/");
    },

    askForDeleteAccount(){
      this.askForDeletion = true;
    },

    async deleteAccount(){
      try {
        console.log("Delete account");
        await identificationController.deleteAccount();
        router.push("/");
      } catch (err) {
        console.log("Error while Delete Account: ", err);
      } finally {
        this.askForDeletion = false;
      }
    }
  
  },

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

    border: 1px solid;
    border-color: var(--color-primary);
}

.content-layout {
    display: flex;
    flex-direction: row;
    gap: 0;

    flex: 1 1 0;
    min-height: 0;
    min-width: 0;
    overflow: hidden;
}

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

.header {
  display: flex;
  align-items: center;
  justify-content: space-between;

  flex-shrink: 0;
  padding: 12px 16px;

  background: var(--color-surface-raised);
  border-bottom: 1px solid var(--color-border);
}

.header h2 {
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

.stats-section {
  flex: 0 0 auto;
  padding: 12px 16px;
  min-width: 0;
}

.page-layout > :deep(.app-footer) {
    flex: 0 0 auto;
    width: 100%;
}
</style>


