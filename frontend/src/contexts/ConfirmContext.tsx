import { createContext, useContext, useState, useCallback, type ReactNode } from 'react'
import { AlertTriangle, X } from 'lucide-react'

interface ConfirmOptions {
  title?: string
  confirmLabel?: string
  cancelLabel?: string
  danger?: boolean
}

interface ConfirmState extends ConfirmOptions {
  message: string
  resolve: (value: boolean) => void
}

type ConfirmFn = (message: string, options?: ConfirmOptions) => Promise<boolean>

const ConfirmContext = createContext<ConfirmFn | null>(null)

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ConfirmState | null>(null)

  const confirm = useCallback<ConfirmFn>((message, options) => {
    return new Promise<boolean>((resolve) => {
      setState({ message, resolve, ...options })
    })
  }, [])

  function settle(result: boolean) {
    state?.resolve(result)
    setState(null)
  }

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {state && (
        <div className="modal-overlay" onClick={() => settle(false)}>
          <div className="modal" style={{ maxWidth: 380 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {state.danger && <AlertTriangle size={18} style={{ color: 'var(--danger)' }} />}
                {state.title ?? 'Confirmar ação'}
              </h3>
              <button className="btn btn-icon" onClick={() => settle(false)}><X size={18} /></button>
            </div>
            <p style={{ fontSize: 14, color: 'var(--text)' }}>{state.message}</p>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={() => settle(false)}>
                {state.cancelLabel ?? 'Cancelar'}
              </button>
              <button
                type="button"
                className={`btn btn-primary${state.danger ? ' btn-danger' : ''}`}
                onClick={() => settle(true)}
              >
                {state.confirmLabel ?? 'Confirmar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  )
}

export function useConfirm() {
  const ctx = useContext(ConfirmContext)
  if (!ctx) throw new Error('useConfirm must be used inside ConfirmProvider')
  return ctx
}
