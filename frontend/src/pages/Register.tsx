import { useState, type FormEvent, type CSSProperties } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import stackedLight from '../assets/logo/stacked-light.svg'

const visuallyHidden: CSSProperties = {
  position: 'absolute', width: 1, height: 1, padding: 0, margin: -1,
  overflow: 'hidden', clip: 'rect(0,0,0,0)', whiteSpace: 'nowrap', border: 0,
}

export default function Register() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (password !== confirmation) {
      setError('As senhas não coincidem.')
      return
    }
    setLoading(true)
    try {
      await register(name, email, password, confirmation)
      navigate('/')
    } catch (err: unknown) {
      const data = (err as { response?: { data?: { errors?: Record<string, string[]>; message?: string } } })
        ?.response?.data
      if (data?.errors) {
        const msgs = Object.values(data.errors).flat()
        setError(msgs.join(' '))
      } else {
        setError(data?.message ?? 'Erro ao criar conta.')
      }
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
          <h2 className="auth-title">Criar conta</h2>
          {error && <p className="form-error">{error}</p>}
          <label className="form-label">
            Nome
            <input className="form-input" type="text" value={name} onChange={(e) => setName(e.target.value)} required />
          </label>
          <label className="form-label">
            E-mail
            <input className="form-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
          </label>
          <label className="form-label">
            Senha
            <input className="form-input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="new-password" />
          </label>
          <label className="form-label">
            Confirmar senha
            <input className="form-input" type="password" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} required autoComplete="new-password" />
          </label>
          <button className="btn btn-primary" type="submit" disabled={loading}>
            {loading ? 'Criando…' : 'Criar conta'}
          </button>
          <p className="auth-switch">
            Já tem conta? <Link to="/login">Entrar</Link>
          </p>
        </form>
      </div>
    </div>
  )
}
