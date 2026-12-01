<template>
  <Teleport to="body">
    <Transition name="overlay">
      <div v-if="visible" class="overlay">
        <div class="overlay-content">

          <div v-if="qrMode" class="qr-popup">

            <div class="qr-popup-header">
              <h2>QR Codes</h2>

              <button
                class="qr-close"
                type="button"
                aria-label="Close"
                @click="$emit('cancel')"
              >
                &times;
              </button>
            </div>

            <div class="qr-grid">

              <div class="qr-card">
                <h3>Tournament</h3>
                <img v-if="tournamentQr" :src="tournamentQr" alt="Tournament QR Code" class="qr-image"/>
                <p class="qr-url">{{ qrUrl }}</p>

                <BaseButton 
                  text="Copy Tournament Link" 
                  :active="true" 
                  @click="copyLink(qrUrl)"
                />
              </div>

              <div class="qr-card">
                <h3>Register</h3>

                <img
                  v-if="registerQr"
                  :src="registerQr"
                  alt="Registration QR Code"
                  class="qr-image"
                />

                <p class="qr-url">
                  {{ registerUrl }}
                </p>

                <BaseButton
                  text="Copy Registration Link"
                  :active="true"
                  @click="copyLink(registerUrl)"
                />
              </div>

            </div>

            <p v-if="copyMessage" class="qr-copy-message">
              {{ copyMessage }}
            </p>

          </div>

          <div v-if="loading && !qrMode" class="spinner"></div>

          <p v-if="text && !qrMode">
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
import QRCode from 'qrcode';
import logo from '@/assets/logo.png';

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
    qrMode: {
      type: Boolean,
      default: false,
    },

    qrUrl: {
      type: String,
      default: '',
    },
  },

  data() {
    return {
      previousOverflow: '',
      tournamentQr: '',
      registerQr: '',
      copyMessage: '',
    };
  },

  computed: {
    keyboardBlocked() {
      if (this.qrMode) return false;

      return this.visible && !(
        (this.checkout || this.question || this.danger) &&
        !this.loading
      );
    },

    registerUrl() {
      if (!this.qrUrl) return '';

      const url = new URL(this.qrUrl);

      url.pathname = url.pathname.replace(/\/+$/, '') + '/register';
      url.search = '';
      url.hash = '';

      return url.toString();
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

    qrMode: {
      immediate: true,
      handler() {
        if (this.qrMode) {
          this.generateQRCodes();
        }
      },
    },

    qrUrl() {
      if (this.qrMode) {
        this.generateQRCodes();
      }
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

    async generateQRCodes() {
      if (!this.qrUrl) return;

      try {
        this.tournamentQr = await this.createQRCode(this.qrUrl);
        this.registerQr = await this.createQRCode(this.registerUrl);
      } catch (error) {
        console.error('Failed to generate QR codes:', error);
      }
    },

    async createQRCode(url) {
      const qrDataUrl = await QRCode.toDataURL(url, {
        errorCorrectionLevel: 'H',
        margin: 2,
        width: 300,
      });

      return new Promise((resolve, reject) => {
        const qrImage = new Image();
        const logoImage = new Image();

        qrImage.onload = () => {
          logoImage.onload = () => {
            const canvas = document.createElement('canvas');
            const context = canvas.getContext('2d');

            canvas.width = 300;
            canvas.height = 300;

            context.drawImage(qrImage, 0, 0, 300, 300);

            const logoSize = 60;
            const padding = 10;
            const backgroundSize = logoSize + padding * 2;

            const x = (300 - backgroundSize) / 2;
            const y = (300 - backgroundSize) / 2;

            context.fillStyle = '#ffffff';
            context.beginPath();
            context.roundRect(
              x,
              y,
              backgroundSize,
              backgroundSize,
              10
            );
            context.fill();

            context.drawImage(
              logoImage,
              x + padding,
              y + padding,
              logoSize,
              logoSize
            );

            resolve(canvas.toDataURL('image/png'));
          };

          logoImage.onerror = reject;
          logoImage.src = logo;
        };

        qrImage.onerror = reject;
        qrImage.src = qrDataUrl;
      });
    },

    async copyLink(url) {
      try {
        await navigator.clipboard.writeText(url);
        this.copyMessage = 'Link copied to clipboard!';
      } catch (error) {
        console.error('Failed to copy link:', error);
        this.copyMessage = 'Could not copy link.';
      }

      setTimeout(() => {
        this.copyMessage = '';
      }, 2000);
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

.qr-popup {
  width: min(900px, 90vw);
  max-height: 90vh;
  overflow-y: auto;

  display: flex;
  flex-direction: column;
  gap: 24px;
}

.qr-popup-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.qr-popup-header h2 {
  margin: 0;
  font-size: 1.6rem;
}

.qr-close {
  border: none;
  background: transparent;
  color: var(--color-primary);

  font-size: 2rem;
  cursor: pointer;
}

.qr-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 32px;
}

.qr-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;

  padding: 24px;

  border: 1px solid var(--color-border);
  background: var(--color-bg);
}

.qr-card h3 {
  margin: 0;
  font-size: 1.3rem;
}

.qr-image {
  width: 100%;
  max-width: 280px;
  height: auto;
  background: white;
}

.qr-url {
  width: 100%;
  margin: 0;

  overflow-wrap: anywhere;
  text-align: center;
  font-size: 0.9rem;
}

.qr-copy-message {
  margin: 0;
  text-align: center;
  color: var(--color-primary);
}

@media (max-width: 650px) {
  .overlay-content {
    width: 95vw;
    max-height: 90vh;
    overflow-y: auto;
    padding: 20px;
  }

  .qr-grid {
    grid-template-columns: 1fr;
    gap: 20px;
  }

  .qr-card {
    padding: 16px;
  }

  .qr-image {
    max-width: 220px;
  }
}
</style>