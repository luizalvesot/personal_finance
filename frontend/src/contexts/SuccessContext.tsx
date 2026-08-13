import { createContext, useContext, useState, useCallback, useRef, type ReactNode } from 'react'
import { Check } from 'lucide-react'

interface SuccessState {
  title: string
  message?: string
}

type SuccessFn = (title: string, message?: string) => void

const SuccessContext = createContext<SuccessFn | null>(null)

const AUTO_DISMISS_MS = 2000

export function SuccessProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SuccessState | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>()

  const showSuccess = useCallback<SuccessFn>((title, message) => {
    if (timer.current) clearTimeout(timer.current)
    setState({ title, message })
    timer.current = setTimeout(() => setState(null), AUTO_DISMISS_MS)
  }, [])

  function dismiss() {
    if (timer.current) clearTimeout(timer.current)
    setState(null)
  }

  return (
    <SuccessContext.Provider value={showSuccess}>
      {children}
      {state && (
        <div className="success-overlay" onClick={dismiss}>
          <div className="success-modal" onClick={(e) => e.stopPropagation()}>
            <div className="success-check-circle">
              <Check size={32} strokeWidth={3} />
            </div>
            <h3>{state.title}</h3>
            {state.message && <p>{state.message}</p>}
          </div>
        </div>
      )}
    </SuccessContext.Provider>
  )
}

export function useSuccess() {
  const ctx = useContext(SuccessContext)
  if (!ctx) throw new Error('useSuccess must be used inside SuccessProvider')
  return ctx
}
