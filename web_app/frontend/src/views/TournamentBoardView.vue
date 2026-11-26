<template>
  <LoadingOverlay
    :visible="loading"
    text="Requesting device..."
    :loading="true"
  />

  <div class="home-container">
    <main class="home">

      <template v-if="!boardAssigned">
        <BaseInput
          v-model="boardNumber"
          placeholder="Set Boardnumber for Tournament"
          type="number"
        />

        <BaseButton
          text="Request new Device"
          :disabled="loading || waitingForApproval || !boardNumber"
          @click="requestBoard"
        />
      </template>

      <template v-else>
        <div class="board-status">
          <h2>Board {{ assignedBoardNumber }}</h2>

          <p>
            Your board has been assigned.
          </p>

          <p>
            Waiting for a match assignment...
          </p>

          <div class="waiting-indicator">
            <span class="dot"></span>
            Waiting for match
          </div>
        </div>
      </template>

      <p v-if="message" class="message">
        {{ message }}
      </p>

    </main>

    <AppFooter />
  </div>
</template>

<script>
import { defineComponent } from 'vue';
import { useRoute } from 'vue-router';

import AppFooter from '@/components/atoms/AppFooter.vue';
import BaseButton from '@/components/atoms/BaseButton.vue';
import BaseInput from '@/components/atoms/BaseInput.vue';
import LoadingOverlay from '@/components/molecules/LoadingOverlay.vue';

import TournamentController from '@/controllers/TournamentController';
import { BoardId } from 'domain-lib';

export default defineComponent({
  name: 'TournamentBoardView',

  components: {
    AppFooter,
    BaseButton,
    BaseInput,
    LoadingOverlay
  },

  data() {
    return {
      tournamentId: null,
      boardNumber: '',
      boardId: null,

      loading: false,
      waitingForApproval: false,
      boardAssigned: false,
      assignedBoardNumber: null,

      pollingInterval: null,
      approvalTimeout: null,

      message: ''
    };
  },

  mounted() {
    const route = useRoute();

    this.tournamentId = route.params.tournamentId;
    this.boardId = BoardId.generate();

    if (!this.boardId) {
      this.boardId = crypto.randomUUID();
      localStorage.setItem('boardId', this.boardId);
    }
  },

  beforeUnmount() {
    this.stopPolling();
  },

  methods: {
    async requestBoard() {
      const number = Number(this.boardNumber);

      if (!this.tournamentId || !this.boardId) {
        this.message = 'Tournament or device ID is missing.';
        return;
      }

      if (!Number.isInteger(number) || number <= 0) {
        this.message = 'Please enter a valid board number.';
        return;
      }

      this.loading = true;
      this.message = '';

      try {
        await TournamentController.requestBoard(
          this.tournamentId,
          this.boardId,
          number
        );

        this.waitingForApproval = true;

        this.message = 'Board request sent.';
        await this.checkBoardStatus();

        if (this.waitingForApproval) {
          this.startPolling();
        }

      } catch (error) {
        console.error('Error requesting board:', error);
        this.message = 'Could not send board request. Please try again.';
      } finally {
        this.loading = false;
      }
    },

    startPolling() {
      this.stopPolling();

      this.pollingInterval = setInterval(async () => {
        await this.checkBoardStatus();
      }, 30000); // 30s

      this.approvalTimeout = setTimeout(async () => {
        await this.handleApprovalTimeout();
      }, 5 * 60 * 1000); // 5min
    },

    stopPolling() {
      if (this.pollingInterval) {
        clearInterval(this.pollingInterval);
        this.pollingInterval = null;
      }

      if (this.approvalTimeout) {
        clearTimeout(this.approvalTimeout);
        this.approvalTimeout = null;
      }
    },

    async handleApprovalTimeout() {
      if (!this.waitingForApproval) return;

      this.stopPolling();

      try {
        await TournamentController.removeBoard(
          this.tournamentId,
          this.boardId
        );

        this.message = 'Request expired. Board was removed.';
      } catch (error) {
        console.error('Error removing board:', error);
        this.message = 'Request expired. Could not remove board.';
      } finally {
        this.waitingForApproval = false;
      }
    },

    async checkBoardStatus() {
      if (!this.waitingForApproval) return;

      try {
        const board = await TournamentController.getBoard(
          this.tournamentId,
          this.boardId
        );

        console.log('Board status:', board);

        if (!this.waitingForApproval) return;

        if (!board) return;
        this.boardAssigned = true;
        this.assignedBoardNumber = board.number;

        // Match exist -> forward
        if (board.match) {
          this.stopPolling();

          this.waitingForApproval = false;

          await this.$router.push({ // TODO use queryparams from Gameview an improce game controller
            path: '/game',
            query: {
              mode: 'online',
              matchId: board.match
            }
          });

          return;
        }

      } catch (error) {
        console.error('Error checking board status:', error);
      }
    },
  }
});
</script>

<style scoped>
.home-container {
  box-sizing: border-box;
  height: 95dvh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.home {
  box-sizing: border-box;
  flex: 1;
  min-height: 0;
  padding: 24px 20px;

  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  gap: 16px;

  overflow-y: auto;
  overflow-x: hidden;
}

.message {
  text-align: center;
}

.board-status {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 12px;

  padding: 32px;
  width: 100%;
  max-width: 400px;

  border: 1px solid var(--color-border);
  border-radius: 12px;
  background: var(--color-surface-raised);
}

.board-status h2 {
  font-size: 2rem;
  color: var(--color-primary);
  margin: 0;
}

.board-status p {
  margin: 0;
}

.waiting-indicator {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--color-text-muted);
}

.dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: #e5a000;
  animation: pulse 1.5s infinite;
}

@keyframes pulse {
  0%, 100% {
    opacity: 1;
  }
  50% {
    opacity: 0.3;
  }
}
</style>
