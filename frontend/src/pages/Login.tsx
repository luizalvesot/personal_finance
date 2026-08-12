import { useState, type FormEvent, type CSSProperties } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import stackedLight from '../assets/logo/stacked-light.svg'

const visuallyHidden: CSSProperties = {
  position: 'absolute', width: 1, height: 1, padding: 0, margin: -1,
  overflow: 'hidden', clip: 'rect(0,0,0,0)', whiteSpace: 'nowrap', border: 0,
}

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const successMessage = (location.state as { message?: string } | null)?.message

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await login(email, password)
      navigate('/')
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ??
        'Falha ao entrar. Verifique suas credenciais.'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-page">
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 24 }}>
        <img src={stackedLight} alt="Personal Finance" style={{ width: 180, height: 'auto' }} />
        <form className="auth-form" onSubmit={handleSubmit}>
          <h1 style={visuallyHidden}>Personal Finance</h1>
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
      </div>
    </div>
  )
}
