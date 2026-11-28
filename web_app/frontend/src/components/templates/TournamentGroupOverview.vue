<template>
    <div class="wrapper">

        <h3 class="title">
            Group Overview
        </h3>

        <BaseDropdown
            v-if="groupOptions.length > 0"
            :options="groupOptions"
            :selected-index="selectedGroupIndex"
            name="group"
            @change="handleGroupChange"
        />

        <template v-if="selectedGroupData">

            <TournamentResultsUnit
                :stage-data="selectedGroupData"
                :participants="participants"
                :show-actions="false"
                :clickable-rows="clickableRows"
            />

            <TournamentParticipantTable
                :key="selectedGroupIndex"
                :standings="true"
                :statistics="false"
                :highlights="false"
                :row-click="false"
                :table-data="selectedGroupStandingsData"
            />

        </template>

        <p v-else class="empty-message">
            No groups available.
        </p>

    </div>
</template>


<script>
import BaseDropdown from '../atoms/BaseDropdown.vue';
import TournamentParticipantTable from './TournamentParticipantTable.vue';
import TournamentResultsUnit from './TournamentResultsUnit.vue';

export default {
    name: "TournamentGroupOverview",

    components: {
        BaseDropdown,
        TournamentParticipantTable,
        TournamentResultsUnit
    },

    props: {
        stageData: {
            type: Object,
            required: true,
            default: () => ({
                groupStage: {}
            })
        },

        participants: {
            type: Array,
            required: true,
            default: () => []
        },

        groupStandingsColumns: {
            type: Array,
            required: true,
            default: () => []
        },

        clickableRows: {
            type: Boolean,
            default: false
        }
    },

    data() {
        return {
            selectedGroupIndex: 0
        };
    },

    computed: {

        groupEntries() {
            return Object.entries(
                this.stageData?.groupStage || {}
            );
        },

        groupOptions() {
            return this.groupEntries.map(([groupName]) =>
                this.formatGroupName(groupName)
            );
        },

        selectedGroupData() {

            const selectedGroup = this.groupEntries[
                this.selectedGroupIndex
            ];

            if (!selectedGroup) {
                return null;
            }

            const [groupName, groupData] = selectedGroup;

            return {
                groupStage: {
                    [groupName]: groupData.matches || []
                }
            };
        },

        selectedGroupStandingsData() {

            const selectedGroup = this.groupEntries[
                this.selectedGroupIndex
            ];

            if (!selectedGroup) {
                return null;
            }

            const [, groupData] = selectedGroup;

            const rows = (groupData.standings || []).map(player => ({
                ...player,
                losses: player.games - player.wins
            }));

            return {
                columns: this.groupStandingsColumns,
                rows
            };
        }

    },

    watch: {

        groupEntries(newGroups) {

            if (
                this.selectedGroupIndex >= newGroups.length
            ) {
                this.selectedGroupIndex = 0;
            }

        }

    },

    methods: {

        handleGroupChange(value) {
            this.selectedGroupIndex = value.selectedIndex;
        },

        formatGroupName(name) {

            const match = name.match(/^group(\d+)$/i);

            return match
                ? `Group ${match[1]}`
                : name;
        },

        handleMatchAction(value) {

            if (value.action === 'edit') {

                this.$emit('match-action', {
                    action: 'edit',
                    stageType: value.row.stageType,
                    stageName: value.row.stageName,
                    match: value.row
                });

            } else {
                console.log("unknown event", value);
            }

        }

    }

};
</script>

<style scoped>

.wrapper {
    width: 100%;
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
    gap: 16px;
}

.title {
    margin-bottom: 4px;
}

.empty-message {
    text-align: center;
    opacity: 0.7;
}

</style>