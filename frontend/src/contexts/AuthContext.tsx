import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react'
import { me, login as apiLogin, logout as apiLogout, register as apiRegister, getCsrfCookie } from '../api/auth'
import type { User } from '../types'

interface AuthContextValue {
  user: User | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  register: (name: string, email: string, password: string, passwordConfirmation: string) => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  const logout = useCallback(async () => {
    try {
      await apiLogout()
    } catch {
      // best-effort
    }
    setUser(null)
  }, [])

  useEffect(() => {
    async function restore() {
      try {
        const { data } = await me()
        setUser(data)
      } catch {
        // Sem sessão ativa — usuário não está logado
      } finally {
        setLoading(false)
      }
    }

    restore()

    const handleUnauthorized = () => setUser(null)
    window.addEventListener('auth:unauthorized', handleUnauthorized)
    return () => window.removeEventListener('auth:unauthorized', handleUnauthorized)
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    await getCsrfCookie()
    const { data } = await apiLogin(email, password)
    setUser(data.user)
  }, [])

  const register = useCallback(async (
    name: string,
    email: string,
    password: string,
    passwordConfirmation: string,
  ) => {
    await getCsrfCookie()
    const { data } = await apiRegister(name, email, password, passwordConfirmation)
    setUser(data.user)
  }, [])

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuthContext() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuthContext must be used inside AuthProvider')
  return ctx
}
