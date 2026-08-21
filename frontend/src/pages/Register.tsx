import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import AuthLayout from '../components/layout/AuthLayout'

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
      navigate('/dashboard')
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
    <AuthLayout>
      <form className="auth-form" onSubmit={handleSubmit}>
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
    </AuthLayout>
  )
}
