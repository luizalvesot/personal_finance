import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { forgotPassword } from '../api/auth'
import AuthLayout from '../components/layout/AuthLayout'

export default function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const { data } = await forgotPassword(email)
      setMessage(data.message)
      setSent(true)
    } catch {
      setError('Não foi possível processar a solicitação. Tente novamente.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout>
      <form className="auth-form" onSubmit={handleSubmit}>
        <h2 className="auth-title">Redefinir senha</h2>

        {sent ? (
          <>
            <p className="form-success">{message}</p>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 8 }}>
              Em desenvolvimento, o link aparece nos logs do backend:<br />
              <code style={{ fontSize: 11 }}>storage/logs/laravel.log</code>
            </p>
            <Link to="/login" className="btn btn-primary" style={{ textAlign: 'center', marginTop: 16 }}>
              Voltar ao login
            </Link>
          </>
        ) : (
          <>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 8 }}>
              Informe seu e-mail e enviaremos um link para redefinir sua senha.
            </p>
            {error && <p className="form-error">{error}</p>}
            <label className="form-label">
              E-mail
              <input
                className="form-input"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoFocus
                autoComplete="email"
              />
            </label>
            <button className="btn btn-primary" type="submit" disabled={loading}>
              {loading ? 'Enviando…' : 'Enviar link'}
            </button>
            <p className="auth-switch">
              <Link to="/login">← Voltar ao login</Link>
            </p>
          </>
        )}
      </form>
    </AuthLayout>
  )
}
