<template>
  <header class="app-header">
    <div class="header-brand">
      <img
        v-if="logo"
        :src="logo"
        :alt="`${siteName} Logo`"
        class="header-logo"
      />

      <span class="header-title">{{ siteName }}</span>
    </div>

    <div class="header-actions">

      <button v-if="syncable"
        class="sync-button"
        :class="{ 'is-syncing': isSyncing }"
        type="button"
        :disabled="isSyncing"
        aria-label="Synchronisieren"
        @click="handleSync"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M20 7v5h-5" />
          <path d="M4 17v-5h5" />
          <path d="M5.6 9a7 7 0 0 1 11.6-2L20 12" />
          <path d="M18.4 15a7 7 0 0 1-11.6 2L4 12" />
        </svg>
      </button>

      <button
        class="menu-toggle"
        :class="{ 'is-open': menuOpen }"
        type="button"
        :aria-expanded="menuOpen"
        aria-label="Menü öffnen"
        @click="menuOpen = !menuOpen"
      >
        <span></span>
        <span></span>
        <span></span>
      </button>
    </div>

    <Transition name="overlay">
      <div
        v-if="menuOpen"
        class="menu-overlay"
        @click="menuOpen = false"
      ></div>
    </Transition>

    <Transition name="drawer">
      <aside v-if="menuOpen" class="side-menu">

        <div class="menu-header">
          <span class="menu-heading">{{navigationName}}</span>
        </div>

        <nav class="menu-navigation">
          <BaseButton
            v-for="(item, index) in menuItems"
            :key="item.id ?? index"
            :text="item.text"
            :to="item.to"
            :active="item.active"
            :danger="item.danger"
            @click="handleMenuClick(item)"
          />
        </nav>

      </aside>
    </Transition>
  </header>
</template>

<script>
import BaseButton from '@/components/atoms/BaseButton.vue';
import logo from "@/assets/logo.png";

export default {
  name: 'AppHeader',

  components: {
    BaseButton,
  },

  props: {
    siteName: {
      type: String,
      default: 'My Website',
    },
    navigationName: {
      type: String,
      default: "Navigation",
    },
    menuItems: {
      type: Array,
      default: () => [],
    },
    syncable: {
      type: Boolean,
      default: false,
    },
    syncAction: {
      type: Function,
      default: null,
    },
  },

  emits: ['menu-click'],

  data() {
    return {
      menuOpen: false,
      isSyncing: false,
      logo,
    };
  },

  methods: {
    handleMenuClick(item) {
      if (!item.to) {
        this.$emit('menu-click', item);

        if (typeof item.action === 'function') {
          item.action();
        }
      }

      this.menuOpen = false;
    },

    async handleSync() {
      if (this.isSyncing) return;
      this.isSyncing = true;

      try {
        if (this.syncAction) {
          await this.syncAction();
        }
      } catch (error) {
        console.error('Error while syncronisation', error);
      } finally {
        this.isSyncing = false;
      }
    },
  },
};
</script>

<style scoped>
.app-header {
  position: relative;
  z-index: 100;
  height: 64px;
  padding: 0 20px;

  display: flex;
  align-items: center;
  justify-content: space-between;

  background: var(--color-primary);
  color: var(--color-on-primary);
}

.header-brand {
  display: flex;
  align-items: center;
  gap: 10px;
}

.header-logo {
  width: 28px;
  height: 28px;
  object-fit: contain;
}

.header-title {
  font-size: 1rem;
  font-weight: 700;
  color: var(--color-on-primary);
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 14px;
}

.sync-button,
.menu-toggle,
.close-button {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 5px;

  border: none;
  background: transparent;
  color: var(--color-on-primary);
  cursor: pointer;
}

.sync-button svg {
  width: 21px;
  height: 21px;
}

.sync-button:disabled {
  opacity: 1;
}

.sync-button.is-syncing svg {
  animation: rotate-sync 1s linear infinite;
}

@keyframes rotate-sync {
  to {
    transform: rotate(360deg);
  }
}

.menu-toggle {
  flex-direction: column;
  gap: 5px;
}

.menu-toggle span {
  width: 21px;
  height: 2px;
  background: var(--color-on-primary);
  transition: transform 200ms ease, opacity 200ms ease;
}

.menu-toggle.is-open span:first-child {
  transform: translateY(7px) rotate(45deg);
}

.menu-toggle.is-open span:nth-child(2) {
  opacity: 0;
}

.menu-toggle.is-open span:last-child {
  transform: translateY(-7px) rotate(-45deg);
}

.menu-overlay {
  position: fixed;
  inset: 64px 0 0;
  z-index: 101;
  background: rgba(0, 0, 0, 0.65);
}

.side-menu {
  position: fixed;
  top: 64px;
  right: 0;
  bottom: 0;
  z-index: 102;

  width: 280px;
  max-width: 85vw;
  padding: 20px 0;

  background: var(--color-surface);
  border-left: 1px solid var(--color-border);
}

.menu-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 20px 16px;

  border-bottom: 1px solid var(--color-border-subtle);
}

.menu-heading {
  color: var(--color-text);
  font-size: 0.85rem;
  font-weight: 700;
  text-transform: uppercase;
}

.close-button {
  font-size: 1.5rem;
}

.menu-navigation {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 20px 0;
}

.drawer-enter-active,
.drawer-leave-active,
.overlay-enter-active,
.overlay-leave-active {
  transition: all 200ms ease;
}

.drawer-enter-from,
.drawer-leave-to {
  transform: translateX(100%);
}

.overlay-enter-from,
.overlay-leave-to {
  opacity: 0;
}


@media (max-width: 480px) {
  .app-header {
    padding: 0 14px;
  }
}
</style>