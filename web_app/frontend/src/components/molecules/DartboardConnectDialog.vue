<template>
  <div v-if="visible" class="backdrop" @click.self="$emit('close')">
    <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="dartboard-dialog-title">
      <h3 id="dartboard-dialog-title">E-Dartboard</h3>

      <template v-if="connection === 'connected'">
        <p class="status ok">
          Connected to <strong>{{ deviceInfo?.name || 'E-Dartboard' }}</strong>
        </p>
        <p class="hint" v-if="boardState">
          Darts in buffer: {{ boardState.count }} / 3
        </p>
        <div class="actions">
         <BaseButton  :danger="true" text="Disconnect"  @click="$emit('disconnect')"/>
         <BaseButton  text="Close"  @click="$emit('close')"/>

        </div>
      </template>

      <template v-else>
        <p v-if="connection === 'connecting' || connection === 'authenticating'" class="status">
          Connecting …
        </p>
        <p v-else-if="connection === 'error' && error" class="status error">{{ error }}</p>
        <p v-if="localError" class="status error">{{ localError }}</p>

        <section v-if="devices.length" class="saved">
          <h4>Known devices</h4>
          <ul>
            <li v-for="device in devices" :key="device.host + ':' + device.port">
              <BaseButton class="device" :text=device.name  @click="$emit('connect-saved', device)"/>
              <BaseButton class="remove" :danger="true" text="x" @click="$emit('remove', device)"/>
            </li>
          </ul>
        </section>

        <section class="add">
          <h4>Add device</h4>
          <label>
            Hostname or IP address
            <BaseInput  v-model="address" placeholder="scoring-3456.local"/>
          </label>
          <label>
            Device token
            <BaseInput  v-model="token" placeholder="shown on the device display"/>
          </label>
          <p class="hint">
            The browser asks once for permission to access devices in your local network. Allow it, otherwise the
            connection to the board is blocked.
          </p>
          <div class="actions">
            <BaseButton :danger="true" text="Cancel" @click="$emit('close')"/>
            <BaseButton :active="true" text="Connect" @click="submit"/>
          </div>
        </section>
      </template>
    </div>
  </div>
</template>

<script>
import BaseButton from '../atoms/BaseButton.vue';
import BaseInput from '../atoms/BaseInput.vue';

export default {
  name: 'DartboardConnectDialog',
  components:{
    BaseButton,
    BaseInput
  },

  props: {
    visible: { type: Boolean, default: false },
    devices: { type: Array, default: () => [] },
    connection: { type: String, default: 'disconnected' },
    error: { type: String, default: null },
    deviceInfo: { type: Object, default: null },
    boardState: { type: Object, default: null }
  },
  emits: ['connect', 'connect-saved', 'remove', 'disconnect', 'close'],
  data() {
    return { address: '', token: '', localError: null };
  },
  computed: {
    busy() {
      return this.connection === 'connecting' || this.connection === 'authenticating';
    }
  },
  watch: {
    visible(value) {
      if (value) this.localError = null;
    }
  },
  methods: {
    submit() {
      this.localError = null;
      this.$emit('connect', { address: this.address, token: this.token });
    },
    showError(message) {
      this.localError = message;
    }
  }
};
</script>

<style scoped>
.backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}
.dialog {
  background: var(--color-bg);
  color: var(--color-primary);
  width: min(92vw, 420px);
  max-height: 90vh;
  overflow-y: auto;
  padding: 1.25rem;
  box-sizing: border-box;
}

h3,
h4 {
  margin: 0 0 .5rem;
}

h4 {
  margin-top: 1rem;
  font-size: .95rem;
}

label {
  display: block;
  margin-top: .75rem;
  font-weight: 600;
  font-size: .9rem;
}

input {
  width: 100%;
  box-sizing: border-box;
  padding: .55rem;
  margin-top: .25rem;
  font-size: 1rem;
}

ul {
  list-style: none;
  margin: 0;
  padding: 0;
}

li {
  display: flex;
  gap: .5rem;
  margin-top: .4rem;
}

.device {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  text-align: left;
}

.device .host {
  font-size: .8rem;
  opacity: .7;
}

.remove {
  width: 2.2rem;
}

.actions {
  display: flex;
  justify-content: flex-end;
  gap: .5rem;
  margin-top: 1rem;
}

.hint {
  font-size: .8rem;
  opacity: .75;
  margin: .75rem 0 0;
}

.status {
  margin: .25rem 0;
}

.status.ok {
  color: var(--color-success);
}

.status.error {
  color: var(--color-danger);
}
</style>