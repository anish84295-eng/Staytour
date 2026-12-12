import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { api, getToken, setToken } from './api'

export type User = { id: number; name: string; email: string; role: 'customer' | 'owner' | 'admin'; phone?: string | null }
type TokenResponse = { access_token: string; user: User }

type AuthValue = {
  user: User | null
  ready: boolean
  login: (email: string, password: string) => Promise<User>
  register: (name: string, email: string, phone: string, password: string, role: 'customer' | 'owner') => Promise<User>
  logout: () => void
  refresh: () => Promise<void>
}

const AuthContext = createContext<AuthValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [ready, setReady] = useState(false)

  // If a token was saved earlier, ask the backend who it belongs to.
  useEffect(() => {
    if (!getToken()) {
      setReady(true)
      return
    }
    api<User>('/auth/me')
      .then(setUser)
      .catch(() => setToken(null))
      .finally(() => setReady(true))
  }, [])

  async function login(email: string, password: string) {
    const r = await api<TokenResponse>('/auth/login', { method: 'POST', body: { email, password } })
    setToken(r.access_token)
    setUser(r.user)
    return r.user
  }

  async function register(name: string, email: string, phone: string, password: string, role: 'customer' | 'owner') {
    const r = await api<TokenResponse>('/auth/register', { method: 'POST', body: { name, email, phone, password, role } })
    setToken(r.access_token)
    setUser(r.user)
    return r.user
  }

  async function refresh() {
    setUser(await api<User>('/auth/me'))
  }

  function logout() {
    setToken(null)
    setUser(null)
  }

  return <AuthContext.Provider value={{ user, ready, login, register, logout, refresh }}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
