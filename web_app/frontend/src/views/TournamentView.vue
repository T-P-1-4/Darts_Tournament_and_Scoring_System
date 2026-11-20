<template>
  
  <div class="home-container">
    
    <AppHeader/> 

    <DynamicTabs :tabs="tabs" />

    <AppFooter />

  </div>
</template>

<script>
import { defineComponent } from 'vue'

import AppFooter from '@/components/atoms/AppFooter.vue'
import DynamicTabs from '@/components/atoms/DynamicTabs.vue'
import AppHeader from '@/components/molecules/AppHeader.vue';

export default defineComponent({
  name: 'TournamentView',

  components: {
    AppFooter,
    DynamicTabs,
    AppHeader // TODO just set sync button and name of tournament
  },

setup() {

  const tournamentSettings = {
    maxParticipants: 32,
    referee: false,

    groupStage: {
        enabled: true,
        started: false,
        groupSize: {
            min: 2,
            max: 12
        },
        returnMatches: false,
        qualifiedPlayers: 8,

        gameConfig: {
            sets: 1,
            legs: 5,
            startMode: 'SI',
            endMode: 'DO',
            startScore: 501
        }
    },

    KOStage: {
        enabled: true,
        started: false,

        gameConfig: {
            sets: 1,
            legs: 5,
            startMode: 'SI',
            endMode: 'DO',
            startScore: 501
        }
    }
};

    const tournamentResults = {
      groupStage: {
        group1: [
          {
            matchId: "1jkdghfouwefhiqe",
            playerIdA: 1,
            participantIdA: 101,
            avgA: 34.2,
            playerIdB: 2,
            participantIdB: 102,
            avgB: 45.3,
            result: "3:1",
            done: true,
            winner: 1
          },
          {
            matchId: "2jkdghfouwefhiqe",
            playerIdA: 3,
            participantIdA: 103,
            avgA: "",
            playerIdB: 4,
            participantIdB: 104,
            avgB: "",
            result: "",
            done: false,
            winner: null
          }
        ],

        group2: [
          {
            matchId: "3jkdghfouwefhiqe",
            playerIdA: 5,
            participantIdA: 105,
            avgA: 34.2,
            playerIdB: 6,
            participantIdB: 106,
            avgB: 55.2,
            result: "2:3",
            done: true,
            winner: 6
          }
        ]
      },

      KOStage: {
        quarterfinal: [
          {
            matchId: "4jkdghfouwefhiqe",
            playerIdA: 1,
            participantIdA: 101,
            avgA: 34.2,
            playerIdB: 5,
            participantIdB: 105,
            avgB: 34.2,
            result: "3:2",
            done: true,
            winner: 1
          }
        ],

        semifinal: [],
        final: []
      }
    }

    const participants = [ // TODO update data eventually lookup for stats?
      { playerId: 1, participantId: 101, name: "Player 1", number:"" },
      { playerId: 2, participantId: 102, name: "Player 2", number:"" },
      { playerId: 3, participantId: 103, name: "Player 3", number:"" },
      { playerId: 4, participantId: 104, name: "Player 4", number:"" },
      { playerId: 5, participantId: 105, name: "Player 5", number:"" },
      { playerId: 6, participantId: 106, name: "Player 6", number:"" }
    ]

    const tabs = [
      {
        id: 'Settings',
        name: 'Settings',
        component: () => import('@/components/templates/TournementSettingsUnit.vue'),

        props: {
              tournamentResults: tournamentResults,
              participants: participants,
              tournamentFormat: tournamentSettings,
          }
      },
      {
        id: 'Participants',
        name: 'Participants',
        component: () => import('@/components/templates/TournamentParticipantTable.vue'),

        props: {
          standings: false,
          statistics: false,
          highlights: false,
          rowClick: true,
          tableData: {
            columns: [
              { key: "number", label: "#" },
              { key: "name", label: "Participant" }
            ],
            rows: participants,
          }
        }
      },
      {
        id: 'Group-Stage',
        name: 'Group-Stage',
        component: () => import('@/components/templates/TournamentGroupOverview.vue'),

          props: {
              stageData: tournamentResults,
              participants: participants,
              clickableRows:true
          }
      
      },
      {
        id: 'KO-Stage',
        name: 'KO-Stage',
        component: () => import('@/components/templates/TournamentKOOverview.vue'),

          props: {
              stageData: tournamentResults,
              participants: participants,
              clickableRows:true
          }
      },
      {
        id: 'Highlights',
        name: 'Highlights',
        component: () => import('@/components/templates/TournamentParticipantTable.vue'),

        props: {
                    standings: false,
                    statistics:false,
                    highlights:true,
                    rowClick: false,
                }
      },
      {
        id: 'Statistics',
        name: 'Statistics',
        component: () => import('@/components/templates/TournamentParticipantTable.vue'),

        props: {
                    standings: false,
                    statistics:true,
                    highlights:false,
                    rowClick: false,
                }
      },
      {
        id: 'Standings',
        name: 'Standings',
        component: () => import('@/components/templates/TournamentParticipantTable.vue'),

        props: {
                    standings: true,
                    statistics:false,
                    highlights:false,
                    rowClick: false,
                }
      },
      {
        id: 'Live-Games',
        name: 'Live-Games',
        component: () => import('@/views/ImprintView.vue')
      },
      
    ]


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