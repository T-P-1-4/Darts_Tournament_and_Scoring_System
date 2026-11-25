<template>
  <div class="home-container">
    <DynamicTabs :tabs="tabs" />
  </div>
</template>

<script>
import { computed, defineComponent } from 'vue'
import DynamicTabs from '@/components/atoms/DynamicTabs.vue'

export default defineComponent({
  name: 'TournamentSettingsUnit',

  components: {
    DynamicTabs
  },

  props: {
    tournamentResults: {
      type: Object,
      required: true,
      default: () => ({
        groupStage: {},
        KOStage: {}
      })
    },

    participants: {
      type: Array,
      required: true,
      default: () => []
    },

    tournamentFormat: {
      type: Object,
      required: true,
      default: () => {}
    },

    tournamentData: {
      type: Object,
      default: () => ({})
    },

    stageData: {
      type: Object,
      default: () => ({})
    }
  },

  emits: ['update-tournament', 'save-settings', 'delete-participant'],

  setup(props, {emit}) {

    const handleUpdateTournament = (updatedData) => {
      emit('update-tournament', updatedData);
    };

    const handleMatchAction = (value) => {
      if (value.action === 'edit') {
        console.log('Edit match:', value.match)
        console.log('Stage:', value.stageType, value.stageName)

        // TODO Open edit result popup Call TournamentController or send to parent component
      }
    };

    const handleSaveSettings = async (settings) => {
        emit('save-settings', settings);
    };

    // event of the participant table (action delete), adjust the name to TournamentSettingsParticipants
    const handleParticipantAction = (value) => {
      if (value?.action === 'delete') {
        emit('delete-participant', value.row ?? value.participant ?? value);
      }
    };

    const tabs = computed(() => [
      {
        id: 'Tournament-Data',
        name: 'Tournament Data',
        component: () => import('@/components/templates/TournamentCreationUnit.vue'),
        props: {
          onCreation: false,
          tournamentData: props.tournamentData,
          onUpdateTournament: handleUpdateTournament
        }
      },
      {
        id: 'GameMode',
        name: 'Game Mode',
        component: () => import('@/components/templates/TournamentGameModeUnit.vue'),
        props: {
          tournamentFormat: props.tournamentFormat,
          onSave: handleSaveSettings,
        }

      },
      {
        id: 'Participants',
        name: 'Participants',
        component: () => import('@/components/templates/TournamentSettingsParticipants.vue'),

        props: {
          onAction: handleParticipantAction,
          tableData: {
            columns: [
              { key: "number", label: "#" },
              { key: "name", label: "Participant" },
              {
                key: "actions",
                label: "Actions",
                type: "button",
                buttonText: "Delete",
                danger: true,
                action: "delete"
              }
            ],

            rows: props.participants,
          }
        }
      },
      {
        id: 'Results',
        name: 'Results',
        component: () => import('@/components/templates/TournamentResultsUnit.vue'),
        props: {
          stageData: props.stageData,
          participants: props.participants,
          showActions: true,
          onMatchAction: handleMatchAction
        }
      },
      {
        id: 'Boards',
        name: 'Boards',
        component: () => import('@/components/templates/TournamentResultsUnit.vue'),
        props: {
          standings: true,
          statistics: false,
          highlights: false,
          rowClick: false,
        }
      }
    ])

    return {
      tabs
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
</style>