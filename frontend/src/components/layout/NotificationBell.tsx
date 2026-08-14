import { useState, useEffect, useRef, useCallback } from 'react'
import { Bell } from 'lucide-react'
import { getUpcomingInvoices } from '../../api/reports'
import { getBudgets } from '../../api/budgets'

const INVOICE_ALERT_DAYS = 5
const BUDGET_WARN_PCT = 0.9

interface AlertItem {
  id: string
  level: 'warning' | 'danger'
  text: string
}

function formatCurrency(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

export default function NotificationBell() {
  const [open, setOpen] = useState(false)
  const [alerts, setAlerts] = useState<AlertItem[]>([])
  const ref = useRef<HTMLDivElement>(null)

  const load = useCallback(async () => {
    try {
      const [invRes, budRes] = await Promise.all([getUpcomingInvoices(), getBudgets()])
      const items: AlertItem[] = []

      invRes.data.data.forEach((inv) => {
        if (inv.paid || inv.days_until_due > INVOICE_ALERT_DAYS) return
        const when = inv.days_until_due < 0
          ? `venceu há ${Math.abs(inv.days_until_due)} dia${Math.abs(inv.days_until_due) === 1 ? '' : 's'}`
          : inv.days_until_due === 0
            ? 'vence hoje'
            : inv.days_until_due === 1
              ? 'vence amanhã'
              : `vence em ${inv.days_until_due} dias`
        items.push({
          id: `invoice-${inv.id}-${inv.invoice_month}`,
          level: inv.days_until_due < 0 ? 'danger' : 'warning',
          text: `Fatura do ${inv.name} (${formatCurrency(inv.invoice_total)}) ${when}`,
        })
      })

      budRes.data.data.forEach((b) => {
        const budget = Number(b.budget)
        const spent = Number(b.spent)
        if (budget <= 0) return
        const pct = spent / budget
        if (pct < BUDGET_WARN_PCT) return
        items.push({
          id: `budget-${b.id}`,
          level: pct >= 1 ? 'danger' : 'warning',
          text: pct >= 1
            ? `Orçamento de ${b.name} estourado (${formatCurrency(spent)} de ${formatCurrency(budget)})`
            : `Orçamento de ${b.name} perto do limite (${Math.round(pct * 100)}%)`,
        })
      })

      setAlerts(items)
    } catch {
      // silencioso — o sino não deve quebrar o resto da tela
    }
  }, [])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [])

  function toggle() {
    setOpen((v) => {
      if (!v) load()
      return !v
    })
  }

  return (
    <div className="notif-menu" ref={ref}>
      <button className="notif-bell" onClick={toggle} title="Alertas" aria-label="Alertas">
        <Bell size={19} />
        {alerts.length > 0 && <span className="notif-badge">{alerts.length}</span>}
      </button>

      {open && (
        <div className="notif-dropdown">
          <div className="notif-dropdown-header">Alertas</div>
          {alerts.length === 0 ? (
            <p className="notif-empty">Nenhum alerta no momento.</p>
          ) : (
            alerts.map((a) => (
              <div key={a.id} className={`notif-item notif-item--${a.level}`}>{a.text}</div>
            ))
          )}
        </div>
      )}
    </div>
  )
}
