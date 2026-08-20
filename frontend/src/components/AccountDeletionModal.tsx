import { useState, type FormEvent } from 'react'
import { X, AlertTriangle } from 'lucide-react'
import { useAuthContext } from '../contexts/AuthContext'
import { requestAccountDeletion } from '../api/auth'

interface AccountDeletionModalProps {
  onClose: () => void
}

export default function AccountDeletionModal({ onClose }: AccountDeletionModalProps) {
  const { refreshUser } = useAuthContext()
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await requestAccountDeletion(password)
      await refreshUser()
      onClose()
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
      setError(msg ?? 'Senha incorreta.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>Excluir minha conta</h3>
          <button className="btn btn-icon" onClick={onClose}><X size={18} /></button>
        </div>

        <p style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 13, color: 'var(--danger-fg)' }}>
          <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
          Todos os seus dados (contas, cartões, transações, categorias, orçamentos e metas) serão
          apagados permanentemente após o prazo de carência. Você pode cancelar a qualquer momento
          antes disso, fazendo login normalmente.
        </p>

        <form onSubmit={handleSubmit}>
          {error && <p className="form-error">{error}</p>}
          <label className="form-label">
            Confirme sua senha atual
            <input
              className="form-input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoFocus
              autoComplete="current-password"
            />
          </label>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancelar</button>
            <button type="submit" className="btn btn-primary btn-danger" disabled={loading}>
              {loading ? 'Enviando…' : 'Solicitar exclusão'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
