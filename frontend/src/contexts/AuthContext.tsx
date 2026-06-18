import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react'
import { setAuthToken } from '../api/axios'
import { me, login as apiLogin, logout as apiLogout, register as apiRegister } from '../api/auth'
import type { User } from '../types'

interface AuthContextValue {
  user: User | null
  token: string | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  register: (name: string, email: string, password: string, passwordConfirmation: string) => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [token, setToken] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const applyToken = useCallback((t: string | null) => {
    setToken(t)
    setAuthToken(t)
    if (t) sessionStorage.setItem('auth_token', t)
    else sessionStorage.removeItem('auth_token')
  }, [])

  const logout = useCallback(async () => {
    try {
      await apiLogout()
    } catch {
      // best-effort
    }
    applyToken(null)
    setUser(null)
  }, [applyToken])

  useEffect(() => {
    const stored = sessionStorage.getItem('auth_token')

    async function restore() {
      if (!stored) { setLoading(false); return }
      applyToken(stored)
      try {
        const { data } = await me()
        setUser(data)
      } catch (err: unknown) {
        const status = (err as { response?: { status?: number } })?.response?.status
        if (status === 401) {
          // Token inválido ou expirado — descarta
          applyToken(null)
        }
        // Outros erros (rede, 5xx): mantém o token; o interceptor tratará futuros 401
      } finally {
        setLoading(false)
      }
    }

    restore()

    const handleUnauthorized = () => {
      sessionStorage.removeItem('auth_token')
      applyToken(null)
      setUser(null)
    }
    window.addEventListener('auth:unauthorized', handleUnauthorized)
    return () => window.removeEventListener('auth:unauthorized', handleUnauthorized)
  }, [applyToken])

  const login = useCallback(async (email: string, password: string) => {
    const { data } = await apiLogin(email, password)
    applyToken(data.token)
    setUser(data.user)
  }, [applyToken])

  const register = useCallback(async (
    name: string,
    email: string,
    password: string,
    passwordConfirmation: string,
  ) => {
    const { data } = await apiRegister(name, email, password, passwordConfirmation)
    applyToken(data.token)
    setUser(data.user)
  }, [applyToken])

  return (
    <AuthContext.Provider value={{ user, token, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuthContext() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuthContext must be used inside AuthProvider')
  return ctx
}
