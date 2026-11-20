<template>
    <div class="wrapper">

        <BaseTable :columns="tableData.columns" 
            :rows="participants" 
            @row-action="handleRowAction" 
        />

        <div class="add-player">
            <BaseInput
                v-model="newPlayerName"
                placeholder="Add Participant"
            />

            <BaseButton
                text="Add"
                :active="true"
                @click="handleAddParticipant"
            />
        </div>

    </div>
</template>

<script>
import BaseButton from '../atoms/BaseButton.vue';
import BaseInput from '../atoms/BaseInput.vue';
import BaseTable from '../atoms/BaseTable.vue';

export default {
    name: "TournamentSettingsParticipants",

    components: {
        BaseTable,
        BaseButton,
        BaseInput
    },

    data() {
        return {
            participants: [...this.tableData.rows],
            newPlayerName: "",
        };
    },

    props: {
        tableData: {
            type: Object,
            required: true,
            default: () => ({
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

                rows: [
                    { playerId: 1, number: 1, name: "eins" },
                   
                ]
            })
        }
    },


    methods: {

        async handleAddParticipant() {
            const name = this.newPlayerName.trim();

            if (!name) return;

            // TODO first call Controller & get participantId back

            const newPlayer = {
                playerId: Date.now(), // TODO set new participantId
                number: this.participants.length + 1,
                name: name
            };

            this.participants.push(newPlayer);

            this.newPlayerName = "";
        },

        async handleDeleteParticipant(value) {
            console.log("Delete:", value);

            // TODO
            // await TournamentController.deleteParticipant(value.playerId);

            this.participants = this.participants.filter(
                participant => participant.playerId !== value.playerId
            );
        },

        async handleRowAction(value) {
            if (value.action === "delete") {
                await this.handleDeleteParticipant(value.row);
            }
        }
    }
};

</script>

<style scoped>
.wrapper {
    width: 100%;
    max-width: 600px;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
}
.add-player {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
}


.add-player :deep(button) {
    flex: 0 0 auto;
    width: auto;
    white-space: nowrap;
}

.add-player :deep(input) {
    width: 100%;
    box-sizing: border-box;
}


</style>