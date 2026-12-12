<template>
  <div @keydown="handleKeydown" tabindex="0">
    <ScoringInputLine :value="inputScore"
      @rest="handleRestEvent"
      @undo="handleUndoEvent"
    />

    <div v-if="visible">
      <div class="placeholder"></div>

      <div class="boards-container">
        <div class="board-left">
          <ShortcutBoard 
            @shortcut-event="handleShortcutEvent"
            @mousedown="$event.preventDefault()"
          />
        </div>

        <div class="board-right">
          <ButtonBoard 
            :checkable="checkable"
            @board-event="handleBoardEvent" 
            @number-event="handleNumberEvent"
            @on-hold="handleOnHold"
            @mousedown="$event.preventDefault()"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import ButtonBoard from '@/components/molecules/ButtonBoard.vue';
import ShortcutBoard from '@/components/molecules/ShortcutBoard.vue';
import ScoringInputLine from '../molecules/ScoringInputLine.vue';

export default {
  name: "ScoringBoards",

  components: {
    ShortcutBoard,
    ButtonBoard,
    ScoringInputLine
  },

  props: {
    checkable: {
      type: Number,
      default: -1
    },
    visible: {
      type: Boolean,
      default: true
    }
  },

  data() {
    return {
      inputScore: ""
    };
  },

  mounted() {
    window.addEventListener("keydown", this.handleKeydown);
  },

  beforeUnmount() {
    window.removeEventListener("keydown", this.handleKeydown);
  },

  methods: {
    handleKeydown(event) {
      if (
        event.target.tagName === "INPUT" ||
        event.target.tagName === "TEXTAREA" ||
        event.target.isContentEditable
      ) {
        return;
      }

      if (/^[0-9]$/.test(event.key)) {
        event.preventDefault();
        this.handleNumberEvent(event.key);
      }
      else if (event.key === "Backspace" || event.key === "Delete") {
        event.preventDefault();
        this.inputScore = this.inputScore.slice(0, -1);
      }
      else if (event.key.toLowerCase() === "r") {
        event.preventDefault();
        this.handleRestEvent();
      }
      else if (event.key.toLowerCase() === "u") {
        event.preventDefault();
        this.handleUndoEvent();
      }
      else if (event.key === "Enter") {
        event.preventDefault();
        this.handleBoardEvent("Enter");
      }
    },

    handleNumberEvent(value) {
      if (this.inputScore.length < 3){
      this.inputScore += value;
      }
    },

    handleBoardEvent(value) {
      if (value === "<" ){
        //maybe optimizing with && this.inputScore.length > 0
        this.inputScore = this.inputScore.slice(0,-1)
      }
      else{
        this.$emit("check-input-event", this.inputScore);
        this.inputScore = ""; 
       }
    },

    handleUndoEvent(){
      this.$emit("check-undo-event");
      this.inputScore = ""; 
    },

    handleRestEvent(){
      this.$emit("check-rest-event", this.inputScore);
      this.inputScore = ""; 
    },

    handleShortcutEvent(value){
      this.$emit("check-input-event", value);
      this.inputScore = "";
    },

    handleOnHold(value) {
      this.$emit("check-hold-event", value);
    }
  },

  emits: [
    "check-input-event",
    "check-rest-event",
    "check-undo-event",
    "check-hold-event"
  ]
};
</script>
<style scoped>
.placeholder {
  margin: 0.2rem;
}

.boards-container {
  display: flex;
  flex-direction: row;
  align-items: stretch;
  gap: 16px;

  width: 100%;
  height: 100%;
  min-height: 0;
  min-width: 0;

  box-sizing: border-box;
  overflow: hidden;
}

.board-left,
.board-right {
  flex: 1;
  min-width: 0;
  min-height: 0;
}

.board-left {
  position: relative;
}

.board-left::after {
  content: "";
  position: absolute;
  top: 0;
  right: -9px;
  width: 2px;
  height: 100%;
  background-color: var(--color-primary);
  pointer-events: none;
}

.board-left :deep(.shortcut-board) {
  position: absolute;
  inset: 0;
}
</style>