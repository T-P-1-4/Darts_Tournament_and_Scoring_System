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
import { InsightController } from '@/controllers/InsightController';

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

      dashboardData: {
        lobbyPlayers: [],
        stats: { avg: [], avg_9D: [], avg_12D: [], avg_15D: [], avg_18D: [] },
        matches: [],
        tournaments: [],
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

      if (!session.loggedIn) {
        this.$router.push('/login');
        return;
      }
        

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
      console.log("in syncronize")
      this.dashboardData.lobbyPlayers = await ChallengeController.loadOpen(); 

      if (!this.playerId) return;
        const insight = await InsightController.loadDashboard(this.playerId);
        if (insight) Object.assign(this.dashboardData, insight); // lobby players is not touched here

    },

    onMenuClick(item) {
      console.log('Menüaktion:', item.id);
    },

    async exportData() {
      this.loading = true;
      try { await InsightController.downloadExport(); } finally { this.loading = false; }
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


