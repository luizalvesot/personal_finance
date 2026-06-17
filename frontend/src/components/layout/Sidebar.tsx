import { NavLink } from 'react-router-dom'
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

const nav = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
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
  const { logout, user } = useAuth()

  const cls = [
    'sidebar',
    open ? 'sidebar--open' : '',
    collapsed ? 'sidebar--collapsed' : '',
  ].filter(Boolean).join(' ')

  return (
    <aside className={cls}>
      <div className="sidebar-top">
        <div className="sidebar-brand">
          <span className="sidebar-brand-text">Finanças</span>
        </div>
        <button
          className="sidebar-collapse-btn"
          onClick={onToggleCollapse}
          title={collapsed ? 'Expandir menu' : 'Minimizar menu'}
          aria-label={collapsed ? 'Expandir menu' : 'Minimizar menu'}
        >
          {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </div>

      {!collapsed && (
        <div className="sidebar-user">{user?.name}</div>
      )}

      <nav className="sidebar-nav">
        {nav.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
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
