<template>
    <LoadingOverlay :visible="sendDatatoBackend" :loading="true" :cancelable="false"
        text="Send Data to Backend" />

    <div class="container">
        <main class="home">
            <div class="textbox">
                <h1>Configure Your Tournament</h1>
            </div>

            <h3>Set Tournamentname*</h3>
            <div class="actions">
                <BaseInput
                    :model-value="name"
                    placeholder="Tournamentname"
                    @update:model-value="name = $event" />
            </div>

            <h3>Select Date and Time*</h3>
            <div class="actions">
                <input ref="dateInput" type="date" v-model="selectedDate" class="datetime-input date-input"
                    @click="openDatePicker" />

                <div class="game-mode">
                    <h3>Hour</h3>

                    <BaseDropdown :options="hourOptions" :selected-index="Number(selectedHour)"
                        :name="'selectedHour'" @change="onTimeDropdownChange" />

                    <h3>Minutes</h3>
                    <BaseDropdown :options="minuteOptions" :selected-index="minuteOptions.indexOf(selectedMinute)"
                        :name="'selectedMinute'" @change="onTimeDropdownChange" />
                </div>

                <p class="datetime-preview">
                    <span>{{ formattedDateTime }}</span>
                </p>
            </div>

            <h3>Tournament Address*</h3>
            <div class="actions">
                <AddressInput v-model="address" />
            </div>

            <h3>Select max count of participants</h3>
            <div class="actions">
                <BaseDropdown
                    :options="participantCountOptions"
                    :selected-index="participantCountOptions.indexOf(
                        participantCount === 0 ? '- No Limit -' : String(participantCount)
                    )"
                    :name="'participantCount'"
                    @change="onDropdownChange" />
            </div>

            <div class="actions start-button" v-if="onCreation">
                <BaseButton text="Create Tournament" :active="true" @click="createTournament" />
            </div>

            <div class="actions start-button" v-if="!onCreation">
                <BaseButton text="Save Changes to Tournament" :active="true" @click="safeChanges" />
            </div>
        </main>
    </div>
</template>

<script>
import BaseButton from '@/components/atoms/BaseButton.vue';
import BaseDropdown from '@/components/atoms/BaseDropdown.vue';
import BaseInput from '@/components/atoms/BaseInput.vue';
import identificationController from '@/controllers/IdentityController';
import TournamentController  from '@/controllers/TournamentController';
import LoadingOverlay from '@/components/molecules/LoadingOverlay.vue';
import AddressInput from '@/components/molecules/AddressInput.vue';

export default {
    name: 'TournamentCreationUnit',

    components: {
        BaseButton,
        BaseDropdown,
        BaseInput,
        LoadingOverlay,
        AddressInput
    },

    props: {
        onCreation: {
            type: Boolean,
            default: false,
        },

        tournamentData: {
            type: Object,
            default: () => ({})
        }
    },

    emits: ['create-tournament','update-tournament'],

    data() {
        const now = new Date();

        const localDate = [
            now.getFullYear(),
            String(now.getMonth() + 1).padStart(2, '0'),
            String(now.getDate()).padStart(2, '0')
        ].join('-');

        const minutes = Math.floor(now.getMinutes() / 15) * 15;
        const initialData = this.onCreation ? {} : this.tournamentData;

        return {
            isLoggedIn: false,
            playerId: null,
            sendDatatoBackend: false,

            name: initialData.tournamentName || '',

            selectedDate: initialData.tournamentDate || localDate,
            selectedHour: initialData.tournamentHour || String(now.getHours()).padStart(2, '0'),
            selectedMinute: initialData.tournamentMinutes || String(minutes).padStart(2, '0'),

            participantCount: initialData.tournamentParticipantCount ?? 0,

            address: {
                street: initialData.tournamentAddress?.street || '',
                postalCode: initialData.tournamentAddress?.postalCode || '',
                city: initialData.tournamentAddress?.city || '',
            },

            participantCountOptions: ['- No Limit -', '4', '8', '16', '32', '64', '128']
        };
    },

    computed: {
        hourOptions() {
            return Array.from(
                { length: 24 },
                (_, i) => String(i).padStart(2, '0')
            );
        },

        minuteOptions() {
            return ['00', '15', '30', '45'];
        },

        selectedDateTime() {
            return `${this.selectedDate}T${this.selectedHour}:${this.selectedMinute}`;
        },

        formattedDateTime() {
            if (!this.selectedDate) return '';
            const [year, month, day] = this.selectedDate.split('-');

            return `${day}.${month}.${year} – ${this.selectedHour}:${this.selectedMinute}`;
        }
    },

    watch: {
        tournamentData: {
            deep: true,
            handler(newData) {
                if (this.onCreation) return;

                this.name = newData.tournamentName || '';
                this.selectedDate = newData.tournamentDate || this.selectedDate;
                this.selectedHour = newData.tournamentHour || this.selectedHour;
                this.selectedMinute = newData.tournamentMinutes || this.selectedMinute;
                this.participantCount = newData.tournamentParticipantCount ?? 0;

                this.address = {
                    street: newData.tournamentAddress?.street || '',
                    postalCode: newData.tournamentAddress?.postalCode || '',
                    city: newData.tournamentAddress?.city || ''
                };
            }
        }
    },

    async mounted() {
        const session = await identificationController.getSession();

        this.isLoggedIn = session.loggedIn;
        this.playerId = session.playerId;
    },

    methods: {

        openDatePicker() {
            const input = this.$refs.dateInput;

            if (!input) return;

            input.showPicker?.();
        },

        onTimeDropdownChange({ name, selectedIndex }) {

            if (name === 'selectedHour') {
                this.selectedHour = this.hourOptions[selectedIndex];
            }

            if (name === 'selectedMinute') {
                this.selectedMinute = this.minuteOptions[selectedIndex];
            }
        },

        onDropdownChange({ name, selectedIndex }) {

            if (name === 'participantCount') {
                const options = this.participantCountOptions;

                if (selectedIndex < 0 || selectedIndex >= options.length) return;

                this.participantCount = selectedIndex === 0
                    ? 0
                    : Number(options[selectedIndex]);

                return;
            }
        },

        getTournamentData() {
            return {
                tournamentId: this.onCreation ? null : this.tournamentData.tournamentId,

                hostId: this.playerId,
                tournamentName: this.name,

                tournamentDate: this.selectedDate,
                tournamentHour: this.selectedHour,
                tournamentMinutes: this.selectedMinute,

                tournamentParticipantCount: this.participantCount,

                tournamentAddress: { ...this.address }
            };
        },

        validateTournamentData(data) {
            if (!data.tournamentName.trim()) {
                alert('Please enter a tournament name.');
                return false;
            }

            if (!data.tournamentDate) {
                alert('Please select a tournament date.');
                return false;
            }

            if (
                !data.tournamentAddress.street ||
                !data.tournamentAddress.postalCode ||
                !data.tournamentAddress.city
            ) {
                alert('Please complete the tournament address.');
                return false;
            }

            return true;
        },

        async createTournament() {
            const tournamentData = this.getTournamentData();

            if (!this.validateTournamentData(tournamentData)) return;

            if (this.onCreation) {
                if (!this.isLoggedIn) {
                    alert('Please log in to create a tournament.');
                    return;
                }

                try {
                    this.sendDatatoBackend = true;
                    // the controller creates the id and sends the data to the tournament-worker
                    const tournamentId = await TournamentController.createTournament(tournamentData);
                    this.$router.push(`/tournament/${tournamentId}`);
                } catch (error) {
                    console.error('Could not create tournament:', error);
                    alert(error.message);
                } finally {
                    this.sendDatatoBackend = false;
                }
            } else {
                this.$emit('update-tournament', tournamentData);
            }
        },

        safeChanges() {
            const tournamentData = this.getTournamentData();

            if (!this.validateTournamentData(tournamentData)) return;

            this.$emit('update-tournament', tournamentData);
        },
    }
};
</script>

<style scoped>
.container {
    box-sizing: border-box;
    min-height: 95dvh;
    display: flex;
    flex-direction: column;
}

.home {
    box-sizing: border-box;
    flex: 1;
    min-height: 0;
    padding: 12px 20px;

    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
}

.textbox {
    width: 100%;
    max-width: 400px;
    margin: 0 0 8px;

    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
}

.textbox h1 {
    margin: 0;
    font-size: 1.8rem;
    line-height: 1.2;
    color: var(--color-primary);
}

.home h3 {
    width: 100%;
    max-width: 400px;
    margin: 8px 0 4px;
    font-size: 1rem;
    line-height: 1.25;
    text-align: center;
}

.home p {
    margin: 4px 0;
    font-size: 0.8rem;
    line-height: 1.2;
    color: var(--color-text);
    text-align: center;
}

.actions {
    width: 100%;
    max-width: 400px;

    display: flex;
    flex-direction: column;
    gap: 6px;
}

.game-mode {
    width: 85%;
    max-width: 400px;
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    align-items: start;
    gap: 8px;
    margin-top: 4px;
}

.datetime-input {
    width: 100%;
    min-width: 0;
    height: 48px;
    padding: 0 12px;

    color: var(--color-primary);
    background: var(--color-bg-subtle);

    border: 1px solid var(--color-border);
    border-radius: 0;

    font-family: inherit;
    font-size: 15px;
    font-weight: 700;

    outline: none;
    box-sizing: border-box;
    color-scheme: dark;
}

.datetime-input:focus {
    border-color: var(--color-primary);
    background: var(--color-surface-raised);
}

.date-input {
    cursor: pointer;
}

.date-input::-webkit-calendar-picker-indicator {
    cursor: pointer;
    padding: 8px;
    filter: invert(88%) sepia(100%) saturate(600%)
        hue-rotate(15deg);
}

.datetime-preview {
    margin: 14px 0 0;
    color: var(--color-muted);
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 1.5px;
}

.datetime-preview span {
    color: var(--color-primary);
    font-weight: 700;
}

.start-button {
    margin-top: 12px;
}

@media (max-width: 480px) {
    .home {
        padding-left: 14px;
        padding-right: 14px;
    }

    .game-mode {
        width: 100%;
        gap: 8px;
    }
}

@media (max-height: 700px) {
    .home {
        justify-content: flex-start;
        padding-top: 8px;
        padding-bottom: 8px;
    }

    .textbox {
        margin-bottom: 4px;
    }

    .home h3 {
        margin-top: 5px;
        margin-bottom: 3px;
    }

    .game-mode {
        gap: 6px;
        margin-top: 2px;
    }

    .start-button {
        margin-top: 8px;
    }
}

</style>