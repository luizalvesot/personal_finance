import { useState, type FormEvent } from 'react'
import { X, ShieldCheck, ShieldOff, KeyRound } from 'lucide-react'
import { useAuthContext } from '../contexts/AuthContext'
import { enableTwoFactor, confirmTwoFactor, disableTwoFactor } from '../api/auth'

type Phase = 'status' | 'enabling' | 'recovery' | 'disabling'

interface TwoFactorModalProps {
  onClose: () => void
}

export default function TwoFactorModal({ onClose }: TwoFactorModalProps) {
  const { user, refreshUser } = useAuthContext()
  const [phase, setPhase] = useState<Phase>('status')
  const [qrCode, setQrCode] = useState('')
  const [secret, setSecret] = useState('')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function startEnable() {
    setError('')
    setLoading(true)
    try {
      const { data } = await enableTwoFactor()
      setQrCode(data.data.qr_code)
      setSecret(data.data.secret)
      setCode('')
      setPhase('enabling')
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
      setError(msg ?? 'Erro ao iniciar a ativação.')
    } finally {
      setLoading(false)
    }
  }

  async function handleConfirm(e: FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const { data } = await confirmTwoFactor(code)
      setRecoveryCodes(data.data.recovery_codes)
      setPhase('recovery')
      await refreshUser()
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
      setError(msg ?? 'Código inválido.')
    } finally {
      setLoading(false)
    }
  }

  async function handleDisable(e: FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await disableTwoFactor(password)
      await refreshUser()
      setPassword('')
      setPhase('status')
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
      setError(msg ?? 'Senha incorreta.')
    } finally {
      setLoading(false)
    }
  }

  function finish() {
    setPhase('status')
    setRecoveryCodes([])
    onClose()
  }

  return (
    <div className="modal-overlay" onClick={phase === 'recovery' ? undefined : onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>Autenticação de dois fatores</h3>
          {phase !== 'recovery' && (
            <button className="btn btn-icon" onClick={onClose}><X size={18} /></button>
          )}
        </div>

        {error && <p className="form-error">{error}</p>}

        {phase === 'status' && (
          user?.two_factor_enabled ? (
            <>
              <p style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--success)' }}>
                <ShieldCheck size={16} /> Ativada nesta conta.
              </p>
              <button className="btn btn-secondary" onClick={() => setPhase('disabling')}>
                <ShieldOff size={15} /> Desativar
              </button>
            </>
          ) : (
            <>
              <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                Adiciona uma camada extra de segurança: além da senha, o login vai pedir um código gerado
                por um app autenticador (Google Authenticator, Authy, etc).
              </p>
              <button className="btn btn-primary" onClick={startEnable} disabled={loading}>
                {loading ? 'Gerando…' : 'Ativar autenticação de dois fatores'}
              </button>
            </>
          )
        )}

        {phase === 'enabling' && (
          <form onSubmit={handleConfirm}>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 8 }}>
              Escaneie o QR code com seu app autenticador e digite o código de 6 dígitos gerado.
            </p>
            {qrCode && (
              <img src={qrCode} alt="QR code para configurar o autenticador" style={{ width: 180, height: 180, margin: '0 auto 8px', display: 'block' }} />
            )}
            <p style={{ fontSize: 12, color: 'var(--text-muted)', textAlign: 'center', marginBottom: 16 }}>
              Não consegue escanear? Digite manualmente: <code>{secret}</code>
            </p>
            <label className="form-label">
              Código de 6 dígitos
              <input
                className="form-input"
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required
                autoFocus
              />
            </label>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={() => setPhase('status')}>Cancelar</button>
              <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading ? 'Confirmando…' : 'Confirmar'}
              </button>
            </div>
          </form>
        )}

        {phase === 'recovery' && (
          <>
            <p style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--success)' }}>
              <ShieldCheck size={16} /> Autenticação de dois fatores ativada!
            </p>
            <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
              Guarde estes códigos de recuperação em local seguro. Cada um só pode ser usado uma vez, caso
              você perca acesso ao app autenticador. Eles não serão mostrados de novo.
            </p>
            <div style={{
              display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6,
              background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 8, padding: 12,
              fontFamily: 'monospace', fontSize: 13,
            }}>
              {recoveryCodes.map((c) => (
                <span key={c} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <KeyRound size={13} style={{ flexShrink: 0, color: 'var(--text-muted)' }} /> {c}
                </span>
              ))}
            </div>
            <div className="modal-footer">
              <button className="btn btn-primary" onClick={finish}>Concluído, já salvei os códigos</button>
            </div>
          </>
        )}

        {phase === 'disabling' && (
          <form onSubmit={handleDisable}>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 8 }}>
              Confirme sua senha atual para desativar a autenticação de dois fatores.
            </p>
            <label className="form-label">
              Senha atual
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
              <button type="button" className="btn btn-secondary" onClick={() => setPhase('status')}>Cancelar</button>
              <button type="submit" className="btn btn-primary btn-danger" disabled={loading}>
                {loading ? 'Desativando…' : 'Desativar'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
