<template>
    <div class="dynamic-tabs">
        <div class="tabs-header">
            <ul class="tabs">
                <li v-for="tab in loadedTabs" :key="tab.id" class="tab" :class="{
                    active: currentTab?.id === tab.id,
                    disabled: tab.disabled
                }">
                    <a href="#" :class="{ active: currentTab?.id === tab.id }" @click.prevent="selectTab(tab)">
                        {{ tab.name }}
                    </a>
                </li>
            </ul>
        </div>

        <div class="tabs-content">
            <component
                v-if="currentTab"
                :is="currentTab.component"
                :key="currentTab.id"
                v-bind="currentTab.props || {}"
            />
          </div>
    </div>
</template>

<script>
import { defineAsyncComponent } from 'vue'

export default {
    name: 'DynamicTabs',

    props: {
        tabs: {
            type: Array,
            required: true
        }
    },

    data() {
        return {
            activeTab: null
        }
    },

    computed: {
        loadedTabs() {
            return this.tabs.map(tab => ({
                ...tab,
                component: typeof tab.component === 'function'
                    ? defineAsyncComponent(tab.component)
                    : tab.component
            }))
        },

        currentTab() {
            return this.loadedTabs.find(
                tab => tab.id === this.activeTab
            ) || this.loadedTabs.find(tab => !tab.disabled)
        }
    },

    methods: {
        selectTab(tab) {
            if (tab.disabled) return
            this.activeTab = tab.id
        }
    }
}
</script>

<style scoped>
.dynamic-tabs {
  width: 100%;
  max-width: 80%;
  margin: 0 auto;

  height: 100%;
  min-height: 0;

  display: flex;
  flex-direction: column;

  background: var(--color-bg);
  color: var(--color-primary);
  overflow: hidden;
}

.tabs-header {
  width: 100%;
  flex-shrink: 0;
  background: var(--color-surface);

  border-bottom: none;
}

.tabs {
  display: flex;
  flex-wrap: wrap;
  list-style: none;
  padding: 0;
  margin: 0;
  gap: 0;
}

.tab {
  flex: 1 1 auto;
  min-width: 100px;
  margin: 0;
  padding: 0;
}

.tab a {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 46px;
  padding: 12px 20px;

  color: var(--color-text);
  background: var(--color-bg);

  border: 2px solid var(--color-border);
  border-right: none;

  text-decoration: none;
  font-size: 14px;
  font-weight: 600;

  transition: background 0.15s ease, color 0.15s ease;
  -webkit-tap-highlight-color: transparent;
}

.tab:last-child a {
  border-right: 2px solid var(--color-border);
}

@media (hover: hover) and (pointer: fine) {
  .tab:not(.disabled) a:hover {
    background: var(--color-surface-hover);
    color: var(--color-primary-hover);
  }
}

.tab.active a {
  color: var(--color-on-primary);
  background: var(--color-primary);

  border-top: 2px solid var(--color-border);
  border-right: 2px solid var(--color-border);
  border-left: 2px solid var(--color-border);
  border-bottom: 2px solid var(--color-border);

  padding-top: 11px;
}

.tab.disabled a {
  color: var(--color-border);
  cursor: not-allowed;
  pointer-events: none;
  border-bottom: solid 2px var(--color-border);
}

.tabs-content {
  flex: 1;
  min-height: 0;
  width: 100%;

  padding: 24px;
  box-sizing: border-box;

  background: var(--color-bg);

  border: solid 2px ;
  border-color: var(--color-border);
  border-top: none;

  overflow-y: auto;
  overflow-x: hidden;
}

.tabs-content::-webkit-scrollbar {
  width: 8px;
}

.tabs-content::-webkit-scrollbar-track {
  background: var(--color-bg-subtle);
}

.tabs-content::-webkit-scrollbar-thumb {
  background: var(--color-border);
}

.tabs-content::-webkit-scrollbar-thumb:hover {
  background: var(--color-primary-muted);
}

@media (hover: none), (pointer: coarse) {
  .tab a {
    transition: none;
  }

  .tab:not(.disabled) a:hover {
    background: var(--color-bg);
    color: var(--color-primary-muted);
  }

  .tab.active a:hover {
    background: var(--color-bg);
    color: var(--color-primary);
  }
}

@media (max-width: 900px) {
  .dynamic-tabs {
    max-width: 100%;
  }

  .tabs {
    flex-wrap: nowrap;
    overflow-x: auto;
  }

  .tab {
    flex: 0 0 auto;
  }

  .tabs-content {
    padding: 16px;
  }
}

</style>