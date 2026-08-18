import { useState, useEffect, useRef, useCallback } from 'react'
import { Bell, X } from 'lucide-react'
import { getUpcomingInvoices } from '../../api/reports'
import { getBudgets } from '../../api/budgets'

const INVOICE_ALERT_DAYS = 5
const BUDGET_WARN_PCT = 0.9
const DISMISSED_KEY = 'notif-dismissed-alerts'

interface AlertItem {
  id: string
  level: 'warning' | 'danger'
  text: string
}

function loadDismissed(): Set<string> {
  try {
    const raw = localStorage.getItem(DISMISSED_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return new Set(Array.isArray(parsed) ? parsed : [])
  } catch {
    return new Set()
  }
}

function formatCurrency(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

export default function NotificationBell() {
  const [open, setOpen] = useState(false)
  const [alerts, setAlerts] = useState<AlertItem[]>([])
  const ref = useRef<HTMLDivElement>(null)
  const dismissedRef = useRef<Set<string>>(loadDismissed())

  const load = useCallback(async () => {
    try {
      const [invRes, budRes] = await Promise.all([getUpcomingInvoices(), getBudgets()])
      const items: AlertItem[] = []
      const currentMonth = new Date().toISOString().slice(0, 7)

      invRes.data.data.forEach((inv) => {
        if (inv.paid || inv.days_until_due > INVOICE_ALERT_DAYS) return
        const id = `invoice-${inv.id}-${inv.invoice_month}`
        if (dismissedRef.current.has(id)) return
        const when = inv.days_until_due < 0
          ? `venceu há ${Math.abs(inv.days_until_due)} dia${Math.abs(inv.days_until_due) === 1 ? '' : 's'}`
          : inv.days_until_due === 0
            ? 'vence hoje'
            : inv.days_until_due === 1
              ? 'vence amanhã'
              : `vence em ${inv.days_until_due} dias`
        items.push({
          id,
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
        const id = `budget-${b.id}-${currentMonth}`
        if (dismissedRef.current.has(id)) return
        items.push({
          id,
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

  function persistDismissed() {
    localStorage.setItem(DISMISSED_KEY, JSON.stringify([...dismissedRef.current]))
  }

  function dismiss(id: string) {
    dismissedRef.current.add(id)
    persistDismissed()
    setAlerts((prev) => prev.filter((a) => a.id !== id))
  }

  function dismissAll() {
    alerts.forEach((a) => dismissedRef.current.add(a.id))
    persistDismissed()
    setAlerts([])
  }

  return (
    <div className="notif-menu" ref={ref}>
      <button className="notif-bell" onClick={toggle} title="Alertas" aria-label="Alertas">
        <Bell size={19} />
        {alerts.length > 0 && <span className="notif-badge">{alerts.length}</span>}
      </button>

      {open && (
        <div className="notif-dropdown">
          <div className="notif-dropdown-header">
            <span>Alertas</span>
            {alerts.length > 0 && (
              <button className="notif-mark-all" onClick={dismissAll}>Marcar todos como visualizados</button>
            )}
          </div>
          {alerts.length === 0 ? (
            <p className="notif-empty">Nenhum alerta no momento.</p>
          ) : (
            alerts.map((a) => (
              <div key={a.id} className={`notif-item notif-item--${a.level}`}>
                <span>{a.text}</span>
                <button
                  className="notif-dismiss"
                  onClick={() => dismiss(a.id)}
                  title="Marcar como visualizado"
                  aria-label="Marcar como visualizado"
                >
                  <X size={13} />
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  )
}
