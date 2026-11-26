<template>
  <LoadingOverlay
    :visible="loading || waitingForApproval"
    :text="waitingForApproval
      ? 'Waiting for host approval...'
      : 'Requesting device...'"
    :loading="true"
  />

  <div class="home-container">
    <main class="home">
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

        this.waitingForApproval = true; // start polling after successfull request
        this.message = 'Board request sent. Waiting for host approval.';

        this.startPolling();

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

        if (board) {
          this.stopPolling();

          this.waitingForApproval = false;
          this.message = 'Board successfully approved.';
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
</style>
