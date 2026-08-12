import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from 'react'
import { updatePreferences } from '../api/auth'
import { useAuthContext } from './AuthContext'

type Theme = 'light' | 'dark'

interface ThemeContextValue {
  theme: Theme
  toggleTheme: () => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

function applyThemeToDom(theme: Theme) {
  document.documentElement.classList.toggle('dark', theme === 'dark')
  if (theme === 'dark') {
    document.documentElement.setAttribute('data-mode', 'dark')
  } else {
    document.documentElement.removeAttribute('data-mode')
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { user } = useAuthContext()
  const [theme, setTheme] = useState<Theme>('dark')

  // Sync theme from user preferences whenever the logged-in user changes
  useEffect(() => {
    const resolved: Theme = (user?.preference?.theme as Theme | undefined) ?? 'dark'
    setTheme(resolved)
    applyThemeToDom(resolved)
  }, [user])

  const toggleTheme = useCallback(async () => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark'
    setTheme(next)
    applyThemeToDom(next)
    try {
      await updatePreferences({ theme: next })
    } catch {
      // revert on failure
      setTheme(theme)
      applyThemeToDom(theme)
    }
  }, [theme])

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useThemeContext() {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useThemeContext must be used inside ThemeProvider')
  return ctx
}
