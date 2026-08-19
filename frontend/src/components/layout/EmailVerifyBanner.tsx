import { useState } from 'react'
import { Mail } from 'lucide-react'
import { useAuthContext } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'
import { resendVerificationEmail } from '../../api/auth'

export default function EmailVerifyBanner() {
  const { user } = useAuthContext()
  const { notify } = useToast()
  const [sending, setSending] = useState(false)

  if (!user || user.email_verified_at) return null

  async function handleResend() {
    setSending(true)
    try {
      const { data } = await resendVerificationEmail()
      notify(data.message, 'success')
    } catch {
      notify('Erro ao reenviar o e-mail de verificação.', 'error')
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="verify-banner">
      <Mail size={16} />
      <span>Confirme seu e-mail para garantir o acesso à sua conta.</span>
      <button className="verify-banner-btn" onClick={handleResend} disabled={sending}>
        {sending ? 'Enviando…' : 'Reenviar e-mail'}
      </button>
    </div>
  )
}
