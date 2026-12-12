<template>
  <div class="button-row">
    <ScoringButton text="1"
      :is-checkable="isCheckable(1)"
      :hold-enabled="isCheckable(1)"
      @score-click="handleScoreClick"
      @on-hold="handleOnHold"
      @mousedown="$event.preventDefault()"
    />

    <ScoringButton text="2"
      :is-checkable="isCheckable(2)"
      :hold-enabled="isCheckable(2)"
      @score-click="handleScoreClick"
      @on-hold="handleOnHold"
      @mousedown="$event.preventDefault()"
    />

    <ScoringButton text="3"
      :is-checkable="isCheckable(3)"
      :hold-enabled="isCheckable(3)"
      @score-click="handleScoreClick"
      @on-hold="handleOnHold"
      @mousedown="$event.preventDefault()"
    />
  </div>

  <div class="button-row">
    <ScoringButton text="4" @score-click="handleScoreClick" @mousedown="$event.preventDefault()" />
    <ScoringButton text="5" @score-click="handleScoreClick" @mousedown="$event.preventDefault()" />
    <ScoringButton text="6" @score-click="handleScoreClick" @mousedown="$event.preventDefault()" />
  </div>

  <div class="button-row">
    <ScoringButton text="7" @score-click="handleScoreClick" @mousedown="$event.preventDefault()" />
    <ScoringButton text="8" @score-click="handleScoreClick" @mousedown="$event.preventDefault()" />
    <ScoringButton text="9" @score-click="handleScoreClick" @mousedown="$event.preventDefault()" />
  </div>

  <div class="button-row">
    <ScoringButton text="<" @score-click="handleScoreClick" @mousedown="$event.preventDefault()" />
    <ScoringButton text="0" @score-click="handleScoreClick" @mousedown="$event.preventDefault()" />
    <ScoringButton text="✓" @score-click="handleScoreClick" @mousedown="$event.preventDefault()" />
  </div>
</template>


<script>
import ScoringButton from "@/components/atoms/ScoringButton.vue";

export default {
  name: "ButtonBoard",

  components: {
    ScoringButton
  },

  props: {
    checkable: {
      type: Number,
      default: -1
    }
  },

  methods: {
    isCheckable(number) {
      return this.checkable >= 1 && number >= this.checkable;
    },

    handleScoreClick(value) {
      if (/^[0-9]$/.test(value)) {
        this.$emit("number-event", value);
      } else {
        this.$emit("board-event", value);
      }
    },

    handleOnHold(value) {
      this.$emit("on-hold", value);
    }
  },

  emits: ["board-event", "number-event", "on-hold"],
};
</script>

<style scoped>
.button-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;

  max-width: 100%;
  min-width: 0;
  box-sizing: border-box;
}

.button-row + .button-row {
  margin-top: 0px;
}

.button-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;

  width: 100%;
  max-width: 100%;
  min-width: 0;

  box-sizing: border-box;
}

.button-row + .button-row {
  margin-top: 0;
}

.button-row :deep(.scoring-btn) {
  width: 100%;
  max-width: 100%;
  aspect-ratio: 1 / 1;

  min-width: 0;
  box-sizing: border-box;
  font-size: clamp(0.8rem, 3vw, 2rem);
  font-weight: bold;
}



@media (max-width: 360px) {
  .button-row {
    gap: 5px;
  }

  .button-row + .button-row {
    margin-top: 5px;
  }
}
</style>