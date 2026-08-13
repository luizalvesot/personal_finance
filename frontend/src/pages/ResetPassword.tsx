import { useState, type FormEvent } from 'react'
import { Link, useSearchParams, useNavigate } from 'react-router-dom'
import { resetPassword } from '../api/auth'
import AuthLayout from '../components/layout/AuthLayout'

export default function ResetPassword() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const token = params.get('token') ?? ''
  const email = params.get('email') ?? ''

  const [password, setPassword] = useState('')
  const [passwordConfirmation, setPasswordConfirmation] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (password !== passwordConfirmation) {
      setError('As senhas não conferem.')
      return
    }
    setLoading(true)
    try {
      await resetPassword(token, email, password, passwordConfirmation)
      navigate('/login', { state: { message: 'Senha redefinida com sucesso. Faça login.' } })
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
      setError(msg ?? 'Token inválido ou expirado.')
    } finally {
      setLoading(false)
    }
  }

  if (!token || !email) {
    return (
      <AuthLayout>
        <div className="auth-form">
          <h2 className="auth-title">Link inválido</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>
            Este link de redefinição é inválido ou expirou.
          </p>
          <Link to="/forgot-password" className="btn btn-primary" style={{ textAlign: 'center', marginTop: 16 }}>
            Solicitar novo link
          </Link>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout>
      <form className="auth-form" onSubmit={handleSubmit}>
        <h2 className="auth-title">Nova senha</h2>
        <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 8 }}>
          Redefinindo senha para <strong>{email}</strong>
        </p>
        {error && <p className="form-error">{error}</p>}
        <label className="form-label">
          Nova senha
          <input
            className="form-input"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={8}
            required
            autoFocus
            autoComplete="new-password"
          />
        </label>
        <label className="form-label">
          Confirmar nova senha
          <input
            className="form-input"
            type="password"
            value={passwordConfirmation}
            onChange={(e) => setPasswordConfirmation(e.target.value)}
            minLength={8}
            required
            autoComplete="new-password"
          />
        </label>
        <button className="btn btn-primary" type="submit" disabled={loading}>
          {loading ? 'Salvando…' : 'Redefinir senha'}
        </button>
        <p className="auth-switch">
          <Link to="/login">← Voltar ao login</Link>
        </p>
      </form>
    </AuthLayout>
  )
}
