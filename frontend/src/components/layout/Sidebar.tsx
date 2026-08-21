import { Link, NavLink } from 'react-router-dom'
import {
  LayoutDashboard,
  ArrowLeftRight,
  Landmark,
  CreditCard,
  Tag,
  BarChart2,
  Gauge,
  Target,
  RefreshCcw,
  LogOut,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import lockupOnDark from '../../assets/logo/lockup-on-dark.svg'
import iconMonoDark from '../../assets/logo/icon-mono-dark.svg'

const nav = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/transactions', label: 'Transações', icon: ArrowLeftRight },
  { to: '/accounts', label: 'Contas', icon: Landmark },
  { to: '/credit-cards', label: 'Cartões', icon: CreditCard },
  { to: '/categories', label: 'Categorias', icon: Tag },
  { to: '/reports', label: 'Relatórios', icon: BarChart2 },
  { to: '/budgets', label: 'Orçamentos', icon: Gauge },
  { to: '/goals', label: 'Metas', icon: Target },
  { to: '/recurring', label: 'Recorrentes', icon: RefreshCcw },
]

interface SidebarProps {
  open: boolean
  onClose: () => void
  collapsed: boolean
  onToggleCollapse: () => void
}

export default function Sidebar({ open, onClose, collapsed, onToggleCollapse }: SidebarProps) {
  const { logout } = useAuth()

  const cls = [
    'sidebar',
    open ? 'sidebar--open' : '',
    collapsed ? 'sidebar--collapsed' : '',
  ].filter(Boolean).join(' ')

  return (
    <aside className={cls}>
      <div className="sidebar-top">
        <Link to="/dashboard" className="sidebar-brand" onClick={onClose}>
          {collapsed ? (
            <img src={iconMonoDark} alt="Personal Finance" style={{ height: 34, width: 'auto' }} />
          ) : (
            <img src={lockupOnDark} alt="Personal Finance" style={{ height: 40, width: 'auto' }} />
          )}
        </Link>
        <button
          className="sidebar-collapse-btn"
          onClick={onToggleCollapse}
          title={collapsed ? 'Expandir menu' : 'Minimizar menu'}
          aria-label={collapsed ? 'Expandir menu' : 'Minimizar menu'}
        >
          {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </div>
      <div style={{ height: 1, background: 'var(--border)', marginBottom: 8, flexShrink: 0 }} />

      <nav className="sidebar-nav">
        {nav.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/dashboard'}
            className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}
            onClick={onClose}
            title={collapsed ? label : undefined}
          >
            <Icon size={18} />
            {!collapsed && <span>{label}</span>}
          </NavLink>
        ))}
      </nav>

      <button
        className="sidebar-logout"
        onClick={() => { logout(); onClose() }}
        title={collapsed ? 'Sair' : undefined}
      >
        <LogOut size={18} />
        {!collapsed && <span>Sair</span>}
      </button>
    </aside>
  )
}
