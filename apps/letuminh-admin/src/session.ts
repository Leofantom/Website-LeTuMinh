import { ref } from 'vue'

/** null = not checked yet */
export const authenticated = ref<boolean | null>(null)
/** In development the admin runs on Vite (5176) and the site on the API (3100); built, both share one origin. */
export const SITE_URL: string = import.meta.env.DEV ? `${location.protocol}//${location.hostname}:3100` : location.origin

export const checkSession = async () => {
  const res = await fetch('/api/auth/me')
  authenticated.value = res.ok && ((await res.json()) as { authenticated: boolean }).authenticated
}

/** Returns an error message, or null on success. */
export const login = async (email: string, password: string): Promise<string | null> => {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  if (res.ok) {
    authenticated.value = true
    return null
  }
  const body = (await res.json().catch(() => null)) as { message?: string } | null
  return body?.message ?? 'Không kết nối được máy chủ'
}

export const logout = async () => {
  await fetch('/api/auth/logout', { method: 'POST' })
  authenticated.value = false
}

export const apiFetch = async (url: string, init?: RequestInit) => {
  const res = await fetch(url, init)
  if (res.status === 401) authenticated.value = false
  return res
}
