import { useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import { useAuthContext } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'
import { cancelAccountDeletion } from '../../api/auth'

export default function DeletionBanner() {
  const { user, refreshUser } = useAuthContext()
  const { notify } = useToast()
  const [cancelling, setCancelling] = useState(false)

  if (!user?.deletion_requested_at) return null

  const scheduledFor = user.deletion_scheduled_for
    ? new Date(user.deletion_scheduled_for).toLocaleDateString('pt-BR')
    : null

  async function handleCancel() {
    setCancelling(true)
    try {
      await cancelAccountDeletion()
      await refreshUser()
      notify('Exclusão da conta cancelada.', 'success')
    } catch {
      notify('Erro ao cancelar a exclusão.', 'error')
    } finally {
      setCancelling(false)
    }
  }

  return (
    <div className="deletion-banner">
      <AlertTriangle size={16} />
      <span>Sua conta será excluída permanentemente em {scheduledFor}.</span>
      <button className="deletion-banner-btn" onClick={handleCancel} disabled={cancelling}>
        {cancelling ? 'Cancelando…' : 'Cancelar exclusão'}
      </button>
    </div>
  )
}
