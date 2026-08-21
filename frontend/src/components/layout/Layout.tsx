import { useState, useEffect } from 'react'
import { Outlet, useLocation, useSearchParams, useNavigate } from 'react-router-dom'
import Sidebar from './Sidebar'
import Header from './Header'
import EmailVerifyBanner from './EmailVerifyBanner'
import DeletionBanner from './DeletionBanner'
import { useSuccess } from '../../contexts/SuccessContext'

const titles: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/transactions': 'Transações',
  '/accounts': 'Contas',
  '/credit-cards': 'Cartões de Crédito',
  '/categories': 'Categorias',
  '/reports': 'Relatórios',
}

function getCollapsed(): boolean {
  return localStorage.getItem('sidebar-collapsed') === 'true'
}

export default function Layout() {
  const { pathname } = useLocation()
  const title = titles[pathname] ?? 'Finanças'
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(getCollapsed)
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const showSuccess = useSuccess()

  function toggleCollapse() {
    setCollapsed((v) => {
      localStorage.setItem('sidebar-collapsed', String(!v))
      return !v
    })
  }

  useEffect(() => {
    const verified = searchParams.get('verified')
    if (verified === '1') {
      showSuccess('E-mail verificado!')
      navigate(pathname, { replace: true })
    } else if (verified === '0') {
      navigate(pathname, { replace: true })
    }
  }, [searchParams, pathname, navigate, showSuccess])

  return (
    <div className="app-shell">
      {sidebarOpen && (
        <div className="sidebar-overlay" onClick={() => setSidebarOpen(false)} />
      )}
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        collapsed={collapsed}
        onToggleCollapse={toggleCollapse}
      />
      <div className="main-area">
        <Header title={title} onMenuClick={() => setSidebarOpen(true)} />
        <EmailVerifyBanner />
        <DeletionBanner />
        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
