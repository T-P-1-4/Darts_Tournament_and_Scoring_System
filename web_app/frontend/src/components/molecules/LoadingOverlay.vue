<template>
  <Teleport to="body">
    <Transition name="overlay">
      <div v-if="visible" class="overlay">
        <div class="overlay-content">

          <div v-if="loading" class="spinner"></div>

          <p v-if="text">
            {{ text }}
          </p>

          <BaseButton
            v-if="loading && cancelable"
            text="Cancel"
            :active="true"
            @click="$emit('cancel')"
          />

          <div
            v-if="!loading && checkout"
            class="checkout-buttons"
          >
            <BaseButton
              v-for="number in checkoutPossibilities"
              :key="number"
              :text="String(number)"
              @click="selectCheckout(number)"
            />
          </div>

          <div
            v-if="!loading && danger"
            class="danger-buttons"
          >
            <BaseButton
              text="Cancel"
              :active="true"
              @click="$emit('cancel')"
            />

            <BaseButton
              :text="dangerText"
              :danger="true"
              @click="$emit('danger')"
            />
          </div>

          <div
            v-if="question"
            class="question-buttons"
          >
            <BaseButton
              :text="questionButton1"
              @click="$emit('question1')"
            />

            <BaseButton
              :text="questionButton2"
              @click="$emit('question2')"
            />
          </div>

        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script>
import BaseButton from '../atoms/BaseButton.vue';

export default {
  name: 'LoadingOverlay',

  components: {
    BaseButton
  },

  emits: ['cancel', 'checkout', 'danger', 'question1', 'question2'],

  props: {
    visible: {
      type: Boolean,
      default: false,
    },
    text: {
      type: String,
      default: '',
    },
    loading: {
      type: Boolean,
      default: true,
    },
    cancelable: {
      type: Boolean,
      default: false,
    },
    checkout: {
      type: Boolean,
      default: false,
    },
    checkoutPossibilities: {
      type: Array,
      default: ()=> [1,2,3]
    },
    danger: {
      type: Boolean,
      default: false,
    },
    dangerText: {
      type: String,
      default: 'Delete',
    },
    question: {
      type: Boolean,
      default: false,
    },
    questionButton1: {
      type: String,
      default: 'Yes',
    },
    questionButton2: {
      type: String,
      default: 'No',
    },
  },

  data() {
    return {
      previousOverflow: '',
    };
  },

  computed: {
    keyboardBlocked() {
      return this.visible && !(
        (this.checkout || this.question || this.danger) &&
        !this.loading
      );
    },
  },

  watch: {
    visible: {
      immediate: true,
      handler() {
        this.updateOverlayState();
      },
    },

    keyboardBlocked() {
      this.updateOverlayState();
    },
  },

  mounted() {
    this.updateOverlayState();
  },

  methods: {
    selectCheckout(number) {
      this.$emit('checkout', number);
    },

    handleCheckoutKey(event) {
      if (!this.visible || this.loading || !this.checkout) return;

      if (['1', '2', '3'].includes(event.key)) {
        event.preventDefault();
        event.stopImmediatePropagation();

        this.selectCheckout(Number(event.key));
      }
    },

    blockKeyboard(event) {
      if (!this.visible || !this.keyboardBlocked) return;

      event.preventDefault();
      event.stopImmediatePropagation();
    },

    updateOverlayState() {
      if (typeof document === 'undefined') return;

      if (this.visible) {
        this.lockPage();
      } else {
        this.unlockPage();
      }
    },

    lockPage() {
      if (typeof document === 'undefined') return;

      if (this.previousOverflow === null) {
        this.previousOverflow = document.body.style.overflow;
      }

      document.body.style.overflow = 'hidden';

      // Remove all listener
      this.removeKeyboardListeners();

      if (this.keyboardBlocked) {
        window.addEventListener('keydown', this.blockKeyboard, true);
        window.addEventListener('keypress', this.blockKeyboard, true);
        window.addEventListener('keyup', this.blockKeyboard, true);
      } else if (this.checkout && !this.question && !this.danger) {
        // Checkout, only allow 1, 2, 3
        window.addEventListener('keydown', this.handleCheckoutKey, true);
      }
    },

    removeKeyboardListeners() {
      window.removeEventListener('keydown', this.blockKeyboard, true);
      window.removeEventListener('keypress', this.blockKeyboard, true);
      window.removeEventListener('keyup', this.blockKeyboard, true);
      window.removeEventListener('keydown', this.handleCheckoutKey, true);
    },

    unlockPage() {
      if (typeof document === 'undefined') return;

      if (this.previousOverflow !== null) {
        document.body.style.overflow = this.previousOverflow;
        this.previousOverflow = null;
      }

      this.removeKeyboardListeners();
    },
  },

  beforeUnmount() {
    this.unlockPage();
  },
};
</script>

<style scoped>
.overlay {
  position: fixed;
  inset: 0;
  z-index: 999999;

  display: flex;
  align-items: center;
  justify-content: center;

  background: rgba(var(--color-bg), 0.85);
  backdrop-filter: blur(4px);
}

.overlay-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 32px;

  padding: 48px;

  background: var(--color-surface);
  border: 2px solid var(--color-border);

  color: var(--color-primary);
}

.overlay-content p {
  margin: 0;
  text-align: center;
}

.checkout-buttons {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 24px;
}

.spinner {
  width: 64px;
  height: 64px;

  border: 3px solid var(--color-border);
  border-top-color: var(--color-primary);
  border-radius: 50%;

  animation: spin 0.75s linear infinite;
}

.overlay-enter-active,
.overlay-leave-active {
  transition: opacity 0.2s ease;
}

.overlay-enter-from,
.overlay-leave-to {
  opacity: 0;
}

.danger-buttons {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 48px;
}

.question-buttons {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 24px;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>