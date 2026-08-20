import { useState, useRef, useEffect, type FormEvent } from 'react'
import { Sun, Moon, Menu, ChevronDown, KeyRound, LogOut, X, ShieldCheck, Download, UserX } from 'lucide-react'
import { useTheme } from '../../hooks/useTheme'
import { useAuthContext } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'
import { changePassword, exportUserData } from '../../api/auth'
import HelpModal from '../HelpModal'
import NotificationBell from './NotificationBell'
import TwoFactorModal from '../TwoFactorModal'
import AccountDeletionModal from '../AccountDeletionModal'

interface HeaderProps {
  title: string
  onMenuClick: () => void
}

export default function Header({ title, onMenuClick }: HeaderProps) {
  const { theme, toggleTheme } = useTheme()
  const { user, logout } = useAuthContext()
  const { notify } = useToast()

  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [showModal, setShowModal] = useState(false)
  const [showHelp, setShowHelp] = useState(false)
  const [showTwoFactor, setShowTwoFactor] = useState(false)
  const [showDeletion, setShowDeletion] = useState(false)
  const [exporting, setExporting] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [pwError, setPwError] = useState('')
  const [pwSuccess, setPwSuccess] = useState('')
  const [pwLoading, setPwLoading] = useState(false)

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [])

  function openChangePassword() {
    setDropdownOpen(false)
    setCurrentPassword('')
    setNewPassword('')
    setConfirmPassword('')
    setPwError('')
    setPwSuccess('')
    setShowModal(true)
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault()
    setPwError('')
    setPwSuccess('')
    if (newPassword !== confirmPassword) {
      setPwError('As senhas não conferem.')
      return
    }
    setPwLoading(true)
    try {
      const { data } = await changePassword(currentPassword, newPassword, confirmPassword)
      setPwSuccess(data.message)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
    } catch (err: unknown) {
      const data = (err as { response?: { data?: { message?: string } } })?.response?.data
      setPwError(data?.message ?? 'Erro ao alterar senha.')
    } finally {
      setPwLoading(false)
    }
  }

  async function handleExportData() {
    setDropdownOpen(false)
    setExporting(true)
    try {
      const { data } = await exportUserData()
      const url = URL.createObjectURL(data)
      const a = document.createElement('a')
      a.href = url
      a.download = `meus-dados-${new Date().toISOString().slice(0, 10)}.json`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    } catch {
      notify('Erro ao exportar os dados.', 'error')
    } finally {
      setExporting(false)
    }
  }

  const initials = user?.name
    ? user.name.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase()
    : '?'

  return (
    <>
      <header className="header">
        <div className="header-left">
          <button className="btn-hamburger" onClick={onMenuClick} aria-label="Abrir menu">
            <Menu size={22} />
          </button>
          <h1 className="header-title">{title}</h1>
        </div>

        <div className="header-right">
          <button className="theme-toggle" onClick={toggleTheme} title="Alternar tema">
            {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
          </button>
          <button className="help-btn" onClick={() => setShowHelp(true)} title="Ajuda">?</button>
          <NotificationBell />

          <div className="user-menu" ref={dropdownRef}>
            <button className="user-menu-btn" onClick={() => setDropdownOpen((v) => !v)}>
              <span className="user-avatar">{initials}</span>
              <span className="user-name">{user?.name ?? ''}</span>
              <ChevronDown size={14} />
            </button>

            {dropdownOpen && (
              <div className="user-dropdown">
                <div className="user-dropdown-header">
                  <div className="user-dropdown-name">{user?.name}</div>
                  <div className="user-dropdown-email">{user?.email}</div>
                </div>
                <button className="user-dropdown-item" onClick={openChangePassword}>
                  <KeyRound size={15} /> Alterar senha
                </button>
                <button className="user-dropdown-item" onClick={() => { setDropdownOpen(false); setShowTwoFactor(true) }}>
                  <ShieldCheck size={15} /> Autenticação de dois fatores
                </button>
                <button className="user-dropdown-item" onClick={handleExportData} disabled={exporting}>
                  <Download size={15} /> {exporting ? 'Exportando…' : 'Exportar meus dados'}
                </button>
                <button className="user-dropdown-item danger" onClick={() => { setDropdownOpen(false); setShowDeletion(true) }}>
                  <UserX size={15} /> Excluir minha conta
                </button>
                <button className="user-dropdown-item danger" onClick={logout}>
                  <LogOut size={15} /> Sair
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {showHelp && <HelpModal onClose={() => setShowHelp(false)} />}
      {showTwoFactor && <TwoFactorModal onClose={() => setShowTwoFactor(false)} />}
      {showDeletion && <AccountDeletionModal onClose={() => setShowDeletion(false)} />}

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Alterar senha</h3>
              <button className="btn btn-icon" onClick={() => setShowModal(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleChangePassword}>
              {pwError && <p className="form-error">{pwError}</p>}
              {pwSuccess && <p className="form-success">{pwSuccess}</p>}
              <label className="form-label">
                Senha atual
                <input
                  className="form-input"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                  autoFocus
                />
              </label>
              <label className="form-label">
                Nova senha
                <input
                  className="form-input"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  minLength={8}
                  required
                  autoComplete="new-password"
                />
              </label>
              <label className="form-label">
                Confirmar nova senha
                <input
                  className="form-input"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  minLength={8}
                  required
                  autoComplete="new-password"
                />
              </label>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary" disabled={pwLoading}>
                  {pwLoading ? 'Salvando…' : 'Salvar senha'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  )
}
