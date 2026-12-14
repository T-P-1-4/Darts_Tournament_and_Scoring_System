<template>
  
  <div class="home-container">
    
    <AppHeader
      :site-name="tournamentData.tournamentName ?? 'Tournament'"
      navigation-name="Tournament"
      :menu-items="menuItems"
      :syncable="true"
      :sync-action="reload"
    />

    <LoadingOverlay
      :visible="loading"
      :loading="true"
      :cancelable="false"
      text="Loading Tournament"
    />

    <LoadingOverlay
      :visible="qrOverlayVisible"
      :loading="false"
      :qr-mode="true"
      :qr-url="currentTournamentUrl"
      :cancelable="true"
      @cancel="qrOverlayVisible = false"
    />
    <p v-if="error" class="error">{{ error }}</p>

    <DynamicTabs v-if="model" :tabs="tabs" />

    <AppFooter/>

  </div>
</template>

<script>
import { computed, defineComponent, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import AppFooter from '@/components/atoms/AppFooter.vue'
import DynamicTabs from '@/components/atoms/DynamicTabs.vue'
import AppHeader from '@/components/molecules/AppHeader.vue';
import LoadingOverlay from '@/components/molecules/LoadingOverlay.vue';
import identificationController from '@/controllers/IdentityController';
import { TournamentController } from '@/controllers/TournamentController';
import { InsightController, mergeTournamentInsight } from '@/controllers/InsightController';


const getTournamentResultsView = (results) => {
    if (!results) {
        return {
            groupStage: {},
            KOStage: {}
        };
    }


    return {
        groupStage: Object.fromEntries(
            Object.entries(results.groupStage || {}).map(
                ([groupName, groupData]) => [
                    groupName,
                    Array.isArray(groupData.matches)
                        ? groupData.matches
                        : []
                ]
            )
        ),

        KOStage: {
            quarterfinal: results.KOStage?.quarterfinal || [],
            semifinal: results.KOStage?.semifinal || [],
            final: results.KOStage?.final || []
        }
    };
};

const participantColumns = [
  { key: "number", label: "#", sortable: true },
  { key: "name", label: "Participant", sortable: true }
];


const highlightColumns = [
  { key: "number", label: "#", sortable: true },
  { key: "name", label: "Participant", sortable: true },
  { key: "shortGames", label: "Short Games", sortable: true },
  { key: "highScores", label: "170+", sortable: true },
  { key: "highFinishes", label: "100+", sortable: true }
];


const statisticsColumns = [
  { key: "name", label: "Participant" },
  { key: "average", label: "Average" },
  { key: "games", label: "Games" },
  { key: "wins", label: "Wins" },
  { key: "losses", label: "Losses" },

  { key: "oneEighties", label: "180s" },
  { key: "scores140Plus", label: "140+" },
  { key: "scores100Plus", label: "100+" },
  { key: "scores80Plus", label: "80+" },
  { key: "scores60Plus", label: "60+" },
  { key: "scores40Plus", label: "40+" },
  { key: "scores20Plus", label: "20+" },
  { key: "scoresUnder20", label: "20-" },

  { key: "average3", label: "3DA" },
  { key: "average6", label: "6DA" },
  { key: "average9", label: "9DA" },
  { key: "average12", label: "12DA" },
  { key: "average15", label: "15DA" },
  { key: "average18", label: "18DA" },

  { key: "bestLeg", label: "Best Leg" }
];


const groupStandingsColumns = [
  { key: "position", label: "#", sortable: true },
  { key: "name", label: "Participant", sortable: true },
  { key: "points", label: "Points", sortable: true },
  { key: "games", label: "Games", sortable: true },
  { key: "wins", label: "W", sortable: true },
  { key: "losses", label: "L", sortable: true },
  { key: "setsWon", label: "Sets Won", sortable: true },
  { key: "setDifference", label: "Sets +/-", sortable: true },
  { key: "legsWon", label: "Legs Won", sortable: true },
  { key: "legDifference", label: "Leg +/-", sortable: true }
];

export default defineComponent({
  name: 'TournamentView',

  components: {
    AppFooter,
    DynamicTabs,
    LoadingOverlay,
    AppHeader 
  },

setup() {
  const route = useRoute();
  const router = useRouter();
  const tournamentId = computed(() => route.params.tournamentId ?? route.params.id);

  // everything the tabs show comes from the TournamentController (data is kept in the tournament-worker)
  const model = ref(null);
  const session = ref({ loggedIn: false, playerId: null });
  const loading = ref(true);
  const error = ref('');

  const tournamentData = computed(
    () => model.value?.tournamentData ?? {}
  );

  // stats of the insight worker, merged into the model of the tournament-worker
  const insight = ref(null);

  // games, wins, losses and the results stay from the tournament
  const merged = computed(() => mergeTournamentInsight(model.value, insight.value));

  // Menu actions
  const useBoard = () => {
    router.push(`/tournament/${tournamentId.value}/board`);
  };

  const startTournament = () =>
    act(() => TournamentController.startTournament(tournamentId.value));

  const startKnockoutStage = () =>
    act(() => TournamentController.startKnockoutStage(tournamentId.value));

  const endTournament = () => {
    
    console.log("boards:",merged.value.boards);
    merged.value.boards.forEach(b => removeBoard(b.boardId));
    act(() => TournamentController.endTournament(tournamentId.value));

  };
  const cancelTournament = () => {
    if (confirm('Cancel the tournament?')) {
      console.log("boards:",merged.value.boards);
      merged.value.boards.forEach(b => removeBoard(b.boardId));
      return act(() =>
        TournamentController.cancelTournament(tournamentId.value)
      );
    }
  };

  const qrOverlayVisible = ref(false);

  const currentTournamentUrl = computed(() => {
    return new URL(
      router.resolve({
        path: route.path,
        query: route.query
      }).href,
      window.location.origin
    ).toString();
  });

  const showQRCodeOverlay = () => {
    qrOverlayVisible.value = true;
  };

  const menuItems = computed(() => {
    const items = [
      {
        id: 'toRegister',
        text: 'Register',
        active: true,
        action: () => router.push(
          `/tournament/${tournamentId.value}/register`
        )
      },
      {
        id: 'useBoard',
        text: 'Use Device as Board',
        action: useBoard
      },
    ];

    if (isHost.value) {
      items.push(
        {
          id: 'startTournament',
          text: 'Start Tournament',
          active: true,
          action: startTournament
        },
        {
          id: 'startKO',
          text: 'Start KO-Phase',
          active: true,
          action: startKnockoutStage
        },
        {
          id: 'endTournament',
          text: 'End Tournament',
          active: true,
          action: endTournament
        },
        {
          id: 'cancelTournament',
          text: 'Cancel Tournament',
          danger: true,
          action: cancelTournament
        }
      );
    }

    items.push(
      {
        id: 'QR',
        text: 'Show QR Codes',
        active: true,
        action: showQRCodeOverlay
      },
    )

    return items;
  });

  // settings and host actions are only for the host of this tournament
  const isHost = computed(
    () =>
      !!model.value &&
      session.value.loggedIn &&
      session.value.playerId === model.value.tournamentData.hostId
  );


  const reload = async () => {
    try {
      const loaded = await TournamentController.loadTournament(tournamentId.value);
      // no games before the start, so no stats to load
      const stats = loaded.status === 'REGISTRATION' ? null : await InsightController.loadTournament(tournamentId.value);
      const average = await InsightController.loadTournamentAverage(tournamentId.value);
      
      const originalName = loaded.tournamentData?.tournamentName ?? 'Tournament';

      const baseName = originalName.split(' (Ø')[0];

      loaded.tournamentData = {
        ...loaded.tournamentData,
        tournamentName:
          average != null
            ? `${baseName} (Ø${average})`
            : baseName
      };

      model.value = loaded;
      insight.value = stats;
      error.value = '';
    } catch (e) {
      error.value = e.message;
    } finally {
      loading.value = false;
    }
  };

  // run an action of the host, then show the new state
  const act = async (action) => {
    try {
      await action();
      await reload();
    } catch (e) {
      alert(e.message);
    }
  };

  const updateTournament = (updatedData) =>
    act(() => TournamentController.updateTournament(tournamentId.value, updatedData));

  const saveTournamentSettings = (settings) =>
    act(() => TournamentController.saveSettings(tournamentId.value, settings));

  const deleteParticipant = (participant) =>
    act(() => TournamentController.removeParticipant(tournamentId.value, participant.participantId));

  const addParticipant = (name) =>
    act(() => TournamentController.register(tournamentId.value, name));

  const acceptBoard = (board) => {
    act(() => TournamentController.acceptBoard(tournamentId.value, board.boardId));
  }

  const removeBoard = (board) => {
    console.log("board remove: ",board);
    act(() => TournamentController.removeBoard(tournamentId.value, board.boardId));
  }

  const changeBoardNumber = (board) => {
    act(() => TournamentController.changeBoardNumber(tournamentId.value, board.boardId, board.number));
  }

  const setMatchWinner = (value) => {
    if (value?.action !== 'set-winner') return;
    return act(() =>
      TournamentController.setMatchWinner(
        tournamentId.value,
        value.match.matchId,
        value.winner.participantId, // participantId, guests have no playerId
      ),
    );
  };

  const hostActions = computed(() => {
    const m = model.value;
    if (!m) return [];
    const id = tournamentId.value;
    const actions = [];

    if (m.status === 'REGISTRATION') {
      actions.push({ text: 'Start Tournament', run: () => act(() => TournamentController.startTournament(id)) });
    }
    // the first KO draw is started by the host, the following rounds are drawn automatically
    if (m.phases.koPending) {
      actions.push({ text: 'Start KO Stage', run: () => act(() => TournamentController.startKnockoutStage(id)) });
    }
    if (m.phases.canEnd) {
      actions.push({ text: 'End Tournament', run: () => act(() => TournamentController.endTournament(id)) });
    }
    if (m.status === 'REGISTRATION' || m.status === 'RUNNING') {
      actions.push({
        text: 'Cancel Tournament',
        run: () => confirm('Cancel the tournament?') && act(() => TournamentController.cancelTournament(id))
      });
    }
    return actions;
  });

  // Group-Stage and KO-Stage only exist when the phase is part of the tournament and was drawn
  const tabs = computed(() => {
    const m = merged.value;
    if (!m) return [];
    const list = [];

    if (isHost.value) {
      list.push({
        id: 'Settings',
        name: 'Settings',
        component: () => import('@/components/templates/TournementSettingsUnit.vue'),

        props: {
              tournamentResults: m.tournamentResults,
              participants: m.participants,
              boards: m.boards,
              tournamentFormat: m.tournamentSettings,
              tournamentData: m.tournamentData,
              stageData: getTournamentResultsView(m.tournamentResults),
              onUpdateTournament: updateTournament,
              onSaveSettings: saveTournamentSettings,
              onDeleteParticipant: deleteParticipant,
              onAddParticipant: addParticipant,
              onAcceptBoard: acceptBoard,
              onDeleteBoard: removeBoard,
              onChangeBoard: changeBoardNumber,
              onSetMatchWinner: setMatchWinner,
          }
      });
    }

    list.push({
      id: 'Participants',
      name: 'Participants',
      component: () => import('@/components/templates/TournamentParticipantTable.vue'),

      props: {
        standings: false,
        statistics: false,
        highlights: false,
        rowClick: true,
        tableData: {
          columns: participantColumns,
          rows: m.participants,
        }
      }
    });

    if (m.phases.group) {
      list.push({
        id: 'Group-Stage',
        name: 'Group-Stage',
        component: () => import('@/components/templates/TournamentGroupOverview.vue'),

          props: {
            stageData: m.tournamentResults,
            participants: m.participants,
            clickableRows: true,
            groupStandingsColumns: groupStandingsColumns
          }
      
      });
    }

    if (m.phases.ko) {
      list.push({
        id: 'KO-Stage',
        name: 'KO-Stage',
        component: () => import('@/components/templates/TournamentKOOverview.vue'),

          props: {
              stageData: m.tournamentResults,
              participants: m.participants,
              clickableRows:true
          }
      });
    }

    // highlights and statistics, stats of the insight worker, games/wins/losses of the tournament
    if (m.status !== 'REGISTRATION') {
      list.push({
        id: 'Highlights',
        name: 'Highlights',
        component: () => import('@/components/templates/TournamentParticipantTable.vue'),

        props: {
          standings: false,
          statistics: false,
          highlights: true,
          rowClick: false,
          tableData: {
            columns: highlightColumns,
            rows: m.highlights,

          }
        }
      });

      list.push({
        id: 'Statistics',
        name: 'Statistics',
        component: () => import('@/components/templates/TournamentParticipantTable.vue'),

        props: {
          standings: false,
          statistics: true,
          highlights: false,
          rowClick: false,
          tableData: {
            columns: statisticsColumns,
            rows: m.statistics,

          }
        }
      });
    }

    // final places exist when the tournament is finished
    if (m.status === 'CLOSED') {
      list.push({
        id: 'Standings',
        name: 'Standings',
        component: () => import('@/components/templates/TournamentParticipantTable.vue'),

        props: {
          standings: true,
          statistics: false,
          highlights: false,
          rowClick: false,
          tableData: {
            columns: participantColumns,
            rows: m.standings,
          }
        }
      });
    }

    list.push({
      id: 'Live-Games',
      name: 'Live-Games',
      component: () => import('@/components/templates/TournamentLiveUnit.vue'),

      props: {
        tournamentId: tournamentId.value,
      }
    });

    return list;
  });

  onMounted(async () => {
    session.value = await identificationController.getSession();
    await reload();
  });

  watch(tournamentId, reload);

  return {
    tabs,
    model,
    loading,
    error,
    isHost,
    hostActions,
    cancelTournament,
    menuItems,
    useBoard,
    startTournament,
    startKnockoutStage,
    endTournament,
    tournamentData,
    currentTournamentUrl,
    qrOverlayVisible,
    reload
  }
}
})
</script>

<style scoped>
.home-container {
  box-sizing: border-box;
  height: 95dvh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.host-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 8px 12px;
}

.error {
  margin: 8px 12px;
  color: var(--color-text);
  text-align: center;
}
</style>