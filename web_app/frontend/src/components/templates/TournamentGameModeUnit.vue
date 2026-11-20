<template>
    <div class="wrapper">

        <h3>Tournament Settings</h3>

        <section class="settings-section">

            <h4>General Settings</h4>

            <div class="setting-row">
                <label for="maxParticipants">
                    Maximum Participants
                </label>

                <BaseInput
                    id="maxParticipants"
                    type="number"
                    :min="2"
                    v-model="localSettings.maxParticipants"
                />
            </div>

            <div class="toggle-row">
                <label for="referee">
                    Referee
                </label>

                <BaseToggelButton
                    id="referee"
                    v-model="localSettings.referee"
                    @change="emitSettings"
                />

            </div>

        </section>

        <section class="settings-section">

            <div class="phase-header">
                <h4>Group Stage</h4>

                <BaseToggelButton
                    :model-value="localSettings.groupStage.enabled"
                    :disabled="!canDisableGroupStage"
                    @change="toggleGroupStage"
                />
            </div>


            <p v-if="localSettings.groupStage.started" class="status">
                Group stage has already started.
            </p>

            <template v-if="localSettings.groupStage.enabled">

                <div class="setting-row">
                    <label for="minGroupSize">
                        Minimum players per group
                    </label>

                    <BaseInput
                        id="minGroupSize"
                        type="number"
                        :min="2"
                        :max="12"
                        v-model="localSettings.groupStage.groupSize.min"
                        @change="validateGroupSize('min')"
                    />
                </div>

                <div class="setting-row">
                    <label for="maxGroupSize">
                        Maximum players per group
                    </label>

                    <BaseInput
                        id="maxGroupSize"
                        type="number"
                        :min="2"
                        :max="12"
                        v-model="localSettings.groupStage.groupSize.max"
                        @change="validateGroupSize('max')"
                    />

                    
                </div>

                <div class="toggle-row">
                    <label for="returnMatches">
                        Return Matches
                    </label>

                    <BaseToggelButton
                        id="returnMatches"
                        v-model="localSettings.groupStage.returnMatches"
                        @change="emitSettings"
                    />
                </div>

                <div v-if="localSettings.KOStage.enabled" class="setting-row">
                    <label for="qualifiedPlayers">
                        Total players advancing to knockout
                    </label>

                    <BaseInput
                        id="qualifiedPlayers"
                        type="number"
                        :min="1"
                        :max="localSettings.maxParticipants"
                        v-model="localSettings.groupStage.qualifiedPlayers"
                        @change="validateQualifiedPlayers"
                    />
                </div>

                <GameConfigEditor
                    v-model="localSettings.groupStage.gameConfig"
                    @update:model-value="emitSettings"
                />

            </template>

        </section>

        <section class="settings-section">

            <div class="phase-header">
                <h4>Knockout Stage</h4>

                <BaseToggelButton
                    :model-value="localSettings.KOStage.enabled"
                    :disabled="!canDisableKOStage"
                    @change="toggleKOStage"
                />
            </div>

            <p v-if="localSettings.KOStage.started" class="status">
                Knockout stage has already started.
            </p>

            <template v-if="localSettings.KOStage.enabled">

                <GameConfigEditor
                    v-model="localSettings.KOStage.gameConfig"
                    @update:model-value="emitSettings"
                />

            </template>

        </section>

        <div class="button-container">
             <BaseButton text="Save Settings" :active="true" @click="saveSettings"/>
        </div>

    </div>
</template>

<script>
import GameConfigEditor from '../molecules/GameConfigEditor.vue';
import BaseToggelButton from '../atoms/BaseToggelButton.vue';
import BaseButton from '../atoms/BaseButton.vue';
import BaseInput from '../atoms/BaseInput.vue';

const defaultGameConfig = () => ({
    sets: 1,
    legs: 5,
    startMode: 'SI',
    endMode: 'DO',
    startScore: 501
});

const defaultSettings = () => ({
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
        gameConfig: defaultGameConfig()
    },

    KOStage: {
        enabled: true,
        started: false,
        gameConfig: defaultGameConfig()
    }
});

export default {
    name: 'TournamentGameModeUnit',

    components: {
        GameConfigEditor,
        BaseToggelButton,
        BaseButton,
        BaseInput
    },

    props: {
        modelValue: {
            type: Object,
            default: defaultSettings
        }
    },

    emits: ['update:modelValue', 'save'],

    data() {
        return {
            localSettings: this.mergeSettings(this.modelValue)
        };
    },

    computed: {

        canDisableGroupStage() {
            return !this.localSettings.groupStage.started;
        },

        canDisableKOStage() {
            return !this.localSettings.KOStage.started;
        }

    },

    watch: {
        modelValue: {
            deep: true,
            handler(value) {
                this.localSettings = this.mergeSettings(value);
            }
        }
    },

    methods: {

        mergeSettings(value) {
            const defaults = defaultSettings();

            return {
                ...defaults,
                ...value,

                groupStage: {
                    ...defaults.groupStage,
                    ...value?.groupStage,

                    groupSize: {
                        ...defaults.groupStage.groupSize,
                        ...value?.groupStage?.groupSize
                    },

                    gameConfig: {
                        ...defaults.groupStage.gameConfig,
                        ...value?.groupStage?.gameConfig
                    }
                },

                KOStage: {
                    ...defaults.KOStage,
                    ...value?.KOStage,

                    gameConfig: {
                        ...defaults.KOStage.gameConfig,
                        ...value?.KOStage?.gameConfig
                    }
                }
            };
        },

        toggleGroupStage(event) {
            if (
                !event.target.checked &&
                !this.canDisableGroupStage
            ) {
                return;
            }

            this.localSettings.groupStage.enabled =
                event.target.checked;


        },

        toggleKOStage(event) {
            if (
                !event.target.checked &&
                !this.canDisableKOStage
            ) {
                return;
            }

            this.localSettings.KOStage.enabled =
                event.target.checked;


        },

        validateGroupSize(changedField) {
            const size = this.localSettings.groupStage.groupSize;

            size.min = Math.max(2, Math.min(12, Number(size.min)));
            size.max = Math.max(2, Math.min(12, Number(size.max)));

            if (size.min > size.max) {
                if (changedField === 'min') {
                    size.max = size.min;
                } else {
                    size.min = size.max;
                }
            }

        },

        validateQualifiedPlayers() {
            const group = this.localSettings.groupStage;

            group.qualifiedPlayers = Math.max(
                1,
                Math.min(
                    this.localSettings.maxParticipants,
                    Number(group.qualifiedPlayers)
                )
            );

        },

        saveSettings() {
            const settings = {
                ...this.localSettings,

                groupStage: {
                    ...this.localSettings.groupStage,
                    groupSize: {
                        ...this.localSettings.groupStage.groupSize
                    },
                    gameConfig: {
                        ...this.localSettings.groupStage.gameConfig
                    }
                },

                KOStage: {
                    ...this.localSettings.KOStage,
                    gameConfig: {
                        ...this.localSettings.KOStage.gameConfig
                    }
                }
            };

            this.$emit('save', settings);
        },

    }
};
</script>

<style scoped>
.wrapper {
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 20px;
}

.settings-section {
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 16px;
    border: 1px solid var(--color-border, #ccc);
}

.settings-section h4 {
    margin: 0;
}

.setting-row,
.toggle-row,
.phase-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
}

.setting-row input {
    width: 90px;
}

.phase-header input {
    width: 20px;
    height: 20px;
}

.status {
    font-size: 0.85rem;
    opacity: 0.7;
}
</style>