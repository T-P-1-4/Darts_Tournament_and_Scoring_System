<template>
  <ScoringInputLine :value="scoreInput"/>
  <div class="boards-container">
    <div class="board-left">
      <ShortcutBoard />
    </div>

    <div class="board-right">
      <ButtonBoard />
    </div>
  </div>
  
</template>

<script>
// @ is an alias to /src
import ButtonBoard from '@/components/molecules/ButtonBoard.vue';
import ShortcutBoard from '@/components/molecules/ShortcutBoard.vue';
import ScoringInputLine from '../molecules/ScoringInputLine.vue';
export default {
  name: 'ScoringBoards',
  components: {
    ShortcutBoard,
    ButtonBoard,
    ScoringInputLine
  },
  

}

</script>

<style scoped>

.boards-container {
  display: flex;
  flex-direction: row;
  align-items: stretch;
  gap: 16px;

  width: 100%;
  min-width: 0;
  box-sizing: border-box;
}

.board-left,
.board-right {
  flex: 1;
  min-width: 0;
}

/* Vertikale Trennlinie */
.board-right {
  border-left: 1px solid var(--color-primary);
  padding-left: 16px;
}
</style>