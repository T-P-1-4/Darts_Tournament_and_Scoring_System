<template>
  <div class="home-container">
    <main class="home">
      <div class="textbox">
        <h1>Login</h1>
        <p>
          Please log in with your credentials. If you do not
          have an account, register first.
        </p>
      </div>

      <BaseInput
        v-model="username"
        placeholder="Username"
      />

      <BaseInput
        v-model="password"
        isPassword
        placeholder="Password"
      />

      <div class="auth">
        <BaseButton
          text="To Registration"
          to="register"
        />

        <BaseButton
          text="Login"
          :active="formValid"
          @click="handleLogin"
        />
      </div>
    </main>

    <AppFooter />
  </div>
</template>

<script>
import { defineComponent, computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import BaseButton from '@/components/atoms/BaseButton.vue'
import AppFooter from '@/components/atoms/AppFooter.vue'
import BaseInput from '@/components/atoms/BaseInput.vue'
import { identificationController } from '@/controllers/IdentityController'

export default defineComponent({
  name: 'LoginView',

  components: {
    BaseButton,
    AppFooter,
    BaseInput
  },
  setup() {
    const router = useRouter()
    const username = ref('')
    const password = ref('')
    const error = ref(null)
    const loading = ref(false)

    const formValid = computed(() => {
      return (
        username.value.trim() !== '' &&
        password.value.length >= 8
      )
    })

    async function handleLogin() {
      if (!formValid.value || loading.value) {
        return
      }

      error.value = null
      loading.value = true

      try {
        const loggedIn = await identificationController.login(
          username.value.trim(),
          password.value
        )

        if (!loggedIn.ok) {
          error.value = loggedIn.error
          return
        }

        await router.push('/dashboard')
      } catch (err) {
        console.error('Login failed:', err)
        error.value = 'Login failed'
      } finally {
        loading.value = false
      }
    }

    return {
      username,
      password,
      error,
      loading,
      formValid,
      handleLogin
    }
  }

})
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
  justify-content: center;
}

.logo {
  width: 160px;
  height: 160px;
  object-fit: contain;
  flex-shrink: 0;
}

.textbox {
  width: 100%;
  max-width: 400px;
  margin: 8px 0 24px;

  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}

.textbox h1 {
  margin: 0 0 8px;
  font-size: 1.8rem;
  color: var(--color-primary);
}

.textbox p {
  margin: 0;
  color: var(--color-text);
}

.actions {
  width: 100%;
  max-width: 400px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.auth {
  width: 85%;
  max-width: 370px;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  margin-top: 12px;
}
</style>
