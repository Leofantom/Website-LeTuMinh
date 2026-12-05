<script setup lang="ts">
import { CmsIcon } from '@mini-cms/admin'
import { ref } from 'vue'
import { login } from './session'

const email = ref('')
const password = ref('')
const error = ref<string | null>(null)
const busy = ref(false)
const showPassword = ref(false)

const submit = async () => {
  busy.value = true
  try {
    error.value = await login(email.value, password.value)
  } catch {
    error.value = 'Không kết nối được máy chủ'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <main class="pg-login">
    <form @submit.prevent="submit">
      <h1>Quản trị website Lê Tự Minh</h1>
      <label class="cms-field"><span class="cms-field__label">Tài khoản</span><input v-model="email" class="cms-input" type="text" name="username" autocomplete="username" autocapitalize="off" spellcheck="false" required /></label>
      <label class="cms-field">
        <span class="cms-field__label">Mật khẩu</span>
        <span class="pg-password">
          <input v-model="password" class="cms-input" :type="showPassword ? 'text' : 'password'" name="password" autocomplete="current-password" autocapitalize="off" spellcheck="false" required />
          <button
            type="button"
            class="pg-password__toggle"
            :aria-label="showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'"
            :title="showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'"
            :aria-pressed="showPassword"
            @click="showPassword = !showPassword"
          >
            <CmsIcon :name="showPassword ? 'eye-off' : 'eye'" :size="16" />
          </button>
        </span>
      </label>
      <p v-if="error" class="cms-error" role="alert">{{ error }}</p>
      <button type="submit" class="cms-button cms-button--primary" :disabled="busy">Đăng nhập</button>
    </form>
  </main>
</template>
