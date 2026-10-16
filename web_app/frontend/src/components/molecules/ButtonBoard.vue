<template>
    <div class="button-row">
        <ScoringButton :text="'1'" @score-click="handleScoreClick"/>
        <ScoringButton :text="'2'" @score-click="handleScoreClick"/>
        <ScoringButton :text="'3'" @score-click="handleScoreClick"/>
    </div>
    <div class="button-row">
        <ScoringButton :text="'4'" @score-click="handleScoreClick"/>
        <ScoringButton :text="'5'" @score-click="handleScoreClick"/>
        <ScoringButton :text="'6'" @score-click="handleScoreClick"/>
    </div>
    <div class="button-row">
        <ScoringButton :text="'7'" @score-click="handleScoreClick"/>
        <ScoringButton :text="'8'" @score-click="handleScoreClick"/>
        <ScoringButton :text="'9'" @score-click="handleScoreClick"/>
    </div>
    <div class="button-row">
        <ScoringButton :text="'<'" @score-click="handleScoreClick"/>
        <ScoringButton :text="'0'" @score-click="handleScoreClick"/>
        <ScoringButton :text="'&#10003;'" @score-click="handleScoreClick"/>
    </div>
  
</template>

<script>
// @ is an alias to /src
import ScoringButton from '@/components/atoms/ScoringButton.vue';
export default {
  name: 'ButtonBoard',
  components: {
    ScoringButton
  },

  methods: {
    handleScoreClick(value) {
      console.log('Geklickter Button:', value)
      if (/[0-9]/.test(value)){
        console.log("NumberEvent");
        this.$emit("number-event", value);
      }
      else {
        console.log("BoardEvent");
        this.$emit("board-event", value);
      }
    }
  },

  emits: ["board-event", "number-event"]

}

</script>

<style scoped>
.button-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;

  width: 100%;
  min-width: 0;
  box-sizing: border-box;
}

.button-row + .button-row {
  margin-top: 0px;
}

.button-row :deep(.scoring-btn) {
  width: 100%;
  aspect-ratio: 1 / 1;
  min-width: 0;
  box-sizing: border-box;
  font-size: clamp(1rem, 2rem, 3rem);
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