<template>
    <div class="container">
        <main class="home">
            <div class="textbox">
                <h1>Configure Your Game</h1>
            </div>

            <h3>Select game mode</h3>
            <RadioButtonList :options="['Local', 'Bot', 'Online']" :selected-index="0" @change="onModeChange" />

            <template v-if="selectedModeIndex !== 2">
                <h3>Set your name</h3>
                <div class="game-mode">
                    <BaseInput :model-value="nameA" @update:model-value="nameA = $event" />
                    <BaseInput v-if="selectedModeIndex === 0" :model-value="nameB" @update:model-value="nameB = $event" />
                </div>
            </template>

            <h3>Select the ruels of your game</h3>

            <div class="game-mode">
                <BaseDropdown :options="['SI', 'DI', 'MI']" :selected-index="0" :name="'startMode'"
                    @change="onDropdownChange" />

                <BaseDropdown :options="['SO', 'DO', 'MO']" :selected-index="1" :name="'endMode'"
                    @change="onDropdownChange" />
            </div>

            <p>Single In - Double Out</p>

            <h3>Select the start score of your game</h3>

            <div class="actions">
                <BaseDropdown :options="['201', '301', '401', '501', '601', '701', '801', '901', '1001']"
                    :selected-index="3" :name="'startScore'" @change="onDropdownChange" />
            </div>

            <h3>Select the mode of your game (Best of)</h3>

            <div class="game-mode">
                <NumberSelector :min="1" name="Sets" :value="1" :step="2"
                    @change="onNumberSelectorChange('sets', $event)" />

                <NumberSelector :min="1" name="Legs" :value="5" :step="2"
                    @change="onNumberSelectorChange('legs', $event)" />
            </div>

            <div class="actions start-button">
                <BaseButton text="Start Game" :active="true" @click="startGame" />
            </div>
        </main>

        <AppFooter />
    </div>
</template>

<script>
import { defineComponent } from 'vue';
import BaseButton from '@/components/atoms/BaseButton.vue';
import AppFooter from '@/components/atoms/AppFooter.vue';
import BaseDropdown from '@/components/atoms/BaseDropdown.vue';
import NumberSelector from '@/components/molecules/NumberSelector.vue';
import BaseInput from '@/components/atoms/BaseInput.vue';
import RadioButtonList from '@/components/molecules/RadioButtonList.vue';

export default defineComponent({
    name: 'LocalGameConfigView',

    components: {
        BaseButton,
        AppFooter,
        BaseDropdown,
        NumberSelector,
        BaseInput,
        RadioButtonList
    },

    data() {
        return {
            // 0 = Local, 1 = Bot, 2 = Online 
            selectedModeIndex: 0,

            nameA: 'Player1',
            nameB: 'Player2',

            gameConfig: {
                mode: 'local',

                config: {
                    sets: 1,
                    legs: 5,
                    startMode: 'SI',
                    endMode: 'DO',
                    startScore: 501,
                },

                displayNameA: 'Player1',
                displayNameB: 'Player2',

                tournamentId: null,

                playerIdA: null,
                playerIdB: null,

                participantIdA: null,
                participantIdB: null,

                referee: null,
                botLevel: null,
            },
        };
    },

    methods: {
        onDropdownChange({ name, selectedIndex }) {
            const options = {
                startMode: ['SI', 'DI', 'MI'],
                endMode: ['SO', 'DO', 'MO'],
                startScore: ['201', '301', '401', '501', '601', '701', '801', '901', '1001'],
            };

            const list = options[name];
            if (!list || selectedIndex < 0 || selectedIndex >= list.length) {
                return;
            }

            const selectedValue = list[selectedIndex];
            if (name === 'startScore') {
                this.gameConfig.config.startScore = Number(selectedValue);
            } else {
                this.gameConfig.config[name] = selectedValue;
            }

            console.log(this.gameConfig.config);
        },

        onNumberSelectorChange(name, value) {
            if (name !== 'sets' && name !== 'legs') {
                return;
            }

            this.gameConfig.config[name] = Number(value);
            console.log(this.gameConfig.config);
        },

        onModeChange({ selectedIndex, value }) {
            console.log('Index:', selectedIndex);
            console.log('Auswahl:', value);
            this.selectedModeIndex = selectedIndex;
        },

        readConfigFromQuery() {
            const q = this.$route.query;

            // Query-Werte können String, Array oder undefined sein
            const str = (key) => {
                const v = Array.isArray(q[key]) ? q[key][0] : q[key];
                return v === undefined || v === null || v === '' ? null : String(v);
            };

            const num = (key) => {
                const v = str(key);
                if (v === null) return null;
                const n = Number(v);
                return Number.isFinite(n) ? n : null;
            };

            const mode = str('mode');
            const validModes = ['quick', 'local', 'online', 'tournament'];

            return {
                mode: validModes.includes(mode) ? mode : null,

                config: {
                    sets: num('sets'),
                    legs: num('legs'),
                    startMode: str('startMode'),
                    endMode: str('endMode'),
                    startScore: num('startScore'),
                },

                displayNameA: str('displayNameA'),
                displayNameB: str('displayNameB'),

                tournamentId: str('tournamentId'),

                playerIdA: str('playerIdA'),
                playerIdB: str('playerIdB'),

                participantIdA: str('participantIdA'),
                participantIdB: str('participantIdB'),

                referee: str('referee'),

                // Wenn gesetzt, ist Player 2 ein Bot
                botLevel: num('botLevel'),
            };
        },

        startGame() {
            const modes = ['local', 'bot', 'online'];
            const mode = modes[this.selectedModeIndex];

            // Namen aus den Inputs übernehmen, nur wenn sie benötigt werden
            // Local: A + B, Bot: nur A, Online: keine
            this.gameConfig.mode = mode;
            this.gameConfig.displayNameA = mode !== 'online' ? this.nameA.trim() : '';
            this.gameConfig.displayNameB = mode === 'local' ? this.nameB.trim() : '';

            const { sets, legs, startMode, endMode, startScore } = this.gameConfig.config;

            // Query aufbauen (Bot = mode local + botLevel, da es keinen mode 'bot' gibt)
            const query = {
                mode: mode === 'bot' ? 'local' : mode,
                sets,
                legs,
                startMode,
                endMode,
                startScore,
            };

            if (this.gameConfig.displayNameA) {
                query.displayNameA = this.gameConfig.displayNameA;
            }
            if (this.gameConfig.displayNameB) {
                query.displayNameB = this.gameConfig.displayNameB;
            }
            if (mode === 'bot') {
                // Platzhalter, bis es eine Auswahl für das Bot-Level gibt
                query.botLevel = this.gameConfig.botLevel ?? 1;
            }

            console.log('Game configuration:', this.gameConfig);

            this.$router.push({ path: '/game', query });
        },


    },
});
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

.start-button {
    margin-top: 12px;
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