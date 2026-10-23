<template>
  <div class="home-container">
    <main class="home">
      <div class="textbox">
        <h1>Registration</h1>
        <p>
          Please set your credentials. If you already have an
          account, please go to Login.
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

      <BaseInput
        v-model="confirmPassword"
        isPassword
        placeholder="Confirm Password"
      />

      <div class="textbox">
        <p>
          Your password needs at least 8 characters,
          at least one number and one special character.
        </p>
      </div>

      <div class="auth">
        <BaseButton
          text="Register"
          :active="formValid"
          @click="handleRegister"
        />

        <BaseButton
          text="To Login"
          to="login"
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

export default defineComponent({
  name: 'RegisterView',

  components: {
    BaseButton,
    AppFooter,
    BaseInput
  },

  setup() {
    const router = useRouter()
    const username = ref('')
    const password = ref('')
    const confirmPassword = ref('')

    const formValid = computed(() => {
      const hasNumber = /\d/.test(password.value)
      const hasSpecialChar = /[^A-Za-z0-9]/.test(password.value)

      return (
        username.value.trim() !== '' &&
        password.value.length >= 8 &&
        hasNumber &&
        hasSpecialChar &&
        password.value === confirmPassword.value
      )
    })

    function handleRegister() {
      if (!formValid.value) {
        console.log('no legal credentials');
        return
      }

      // await api/access return token/ boolean ? 
      console.log('check register', username.value, password.value);

      let successfullRegister = false
      if (successfullRegister){
        // if legal register go to dashboard
        router.push('/dashboard');
      }
    }

    return {
      username,
      password,
      confirmPassword,
      formValid,
      handleRegister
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
