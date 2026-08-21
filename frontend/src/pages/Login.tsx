import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import AuthLayout from '../components/layout/AuthLayout'

export default function Login() {
  const { login, completeTwoFactorChallenge } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [needsTwoFactor, setNeedsTwoFactor] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const successMessage = (location.state as { message?: string } | null)?.message

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const { twoFactorRequired } = await login(email, password)
      if (twoFactorRequired) {
        setNeedsTwoFactor(true)
      } else {
        navigate('/dashboard')
      }
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ??
        'Falha ao entrar. Verifique suas credenciais.'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  async function handleTwoFactorSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await completeTwoFactorChallenge(code)
      navigate('/dashboard')
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ??
        'Código inválido.'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  if (needsTwoFactor) {
    return (
      <AuthLayout>
        <form className="auth-form" onSubmit={handleTwoFactorSubmit}>
          <h2 className="auth-title">Verificação em duas etapas</h2>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', textAlign: 'center' }}>
            Digite o código do seu app autenticador, ou um código de recuperação.
          </p>
          {error && <p className="form-error">{error}</p>}
          <label className="form-label">
            Código
            <input
              className="form-input"
              type="text"
              inputMode="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              required
              autoFocus
              autoComplete="one-time-code"
            />
          </label>
          <button className="btn btn-primary" type="submit" disabled={loading}>
            {loading ? 'Verificando…' : 'Confirmar'}
          </button>
          <p className="auth-switch">
            <Link to="/login" onClick={() => setNeedsTwoFactor(false)}>← Voltar ao login</Link>
          </p>
        </form>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout>
      <form className="auth-form" onSubmit={handleSubmit}>
        <h2 className="auth-title">Entrar</h2>
        {successMessage && <p className="form-success">{successMessage}</p>}
        {error && <p className="form-error">{error}</p>}
        <label className="form-label">
          E-mail
          <input
            className="form-input"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
          />
        </label>
        <label className="form-label">
          <span style={{ display: 'flex', justifyContent: 'space-between' }}>
            Senha
            <Link to="/forgot-password" tabIndex={-1} style={{ fontSize: 12, fontWeight: 400 }}>
              Esqueceu a senha?
            </Link>
          </span>
          <input
            className="form-input"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
          />
        </label>
        <button className="btn btn-primary" type="submit" disabled={loading}>
          {loading ? 'Entrando…' : 'Entrar'}
        </button>
        <p className="auth-switch">
          Não tem conta? <Link to="/register">Criar conta</Link>
        </p>
      </form>
    </AuthLayout>
  )
}
