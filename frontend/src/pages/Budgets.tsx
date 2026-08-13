import { useState, useEffect, type FormEvent } from 'react'
import { Trash2, Plus, X, Lightbulb } from 'lucide-react'
import { getBudgets, upsertBudget, deleteBudget } from '../api/budgets'
import { getCategories } from '../api/categories'
import { getExpensesByCategory } from '../api/reports'
import { useConfirm } from '../contexts/ConfirmContext'
import { useSuccess } from '../contexts/SuccessContext'
import type { BudgetStatus, Category } from '../types'
import CurrencyInput from '../components/ui/CurrencyInput'

function formatCurrency(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function BudgetBar({ spent, budget, color }: { spent: number; budget: number; color: string }) {
  const pct = budget > 0 ? Math.min((spent / budget) * 100, 100) : 0
  const barColor = pct >= 100 ? 'var(--expense)' : pct >= 80 ? 'var(--invoice)' : color
  return (
    <div style={{ marginTop: 4 }}>
      <div className="bar-track">
        <div className="bar-fill" style={{ width: `${pct}%`, background: barColor, transition: 'width .3s' }} />
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>
        <span style={{ color: barColor, fontWeight: 500 }}>{formatCurrency(spent)}</span>
        <span>{pct.toFixed(0)}% de {formatCurrency(budget)}</span>
      </div>
    </div>
  )
}

interface Suggestion {
  category_id: number
  name: string
  color: string
  avg: number
  months: number
}

function last3MonthsRange() {
  const now = new Date()
  const endDate = new Date(now.getFullYear(), now.getMonth(), 0)
  const startDate = new Date(now.getFullYear(), now.getMonth() - 3, 1)
  return {
    start: startDate.toISOString().slice(0, 10),
    end: endDate.toISOString().slice(0, 10),
    months: 3,
  }
}

export default function Budgets() {
  const confirmAction = useConfirm()
  const showSuccess = useSuccess()
  const [budgets, setBudgets] = useState<BudgetStatus[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [showModal, setShowModal] = useState(false)
  const [categoryId, setCategoryId] = useState('')
  const [amount, setAmount] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const [showSuggestions, setShowSuggestions] = useState(false)
  const [suggestions, setSuggestions] = useState<Suggestion[]>([])
  const [suggestionsLoading, setSuggestionsLoading] = useState(false)
  const [applying, setApplying] = useState<number | null>(null)

  async function load() {
    const [b, c] = await Promise.all([getBudgets(), getCategories()])
    setBudgets(b.data.data)
    setCategories(c.data.data)
  }

  useEffect(() => { load() }, [])

  async function openSuggestions() {
    setShowSuggestions(true)
    setSuggestionsLoading(true)
    try {
      const { start, end, months } = last3MonthsRange()
      const res = await getExpensesByCategory(start, end)
      const built: Suggestion[] = res.data.data.map((row) => ({
        category_id: row.category_id,
        name: row.name,
        color: row.color,
        avg: Math.ceil(Number(row.total) / months),
        months,
      }))
      setSuggestions(built)
    } finally {
      setSuggestionsLoading(false)
    }
  }

  async function applySuggestion(s: Suggestion) {
    setApplying(s.category_id)
    try {
      await upsertBudget(s.category_id, s.avg)
      await load()
    } finally {
      setApplying(null)
    }
  }

  const expenseCategories = categories.filter((c) => c.type === 'expense')
  const budgetedIds = new Set(budgets.map((b) => b.category_id))
  const available = expenseCategories.filter((c) => !budgetedIds.has(c.id))

  function openModal() {
    setCategoryId(available[0]?.id.toString() ?? '')
    setAmount('')
    setError('')
    setShowModal(true)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!categoryId || !amount) return
    setLoading(true)
    try {
      await upsertBudget(Number(categoryId), Number(amount))
      setShowModal(false)
      showSuccess('Orçamento salvo!')
      load()
    } catch {
      setError('Erro ao salvar orçamento.')
    } finally {
      setLoading(false)
    }
  }

  async function handleDelete(id: number) {
    if (!(await confirmAction('Remover este orçamento?', { danger: true }))) return
    await deleteBudget(id)
    load()
  }

  const totalBudget = budgets.reduce((s, b) => s + Number(b.budget), 0)
  const totalSpent  = budgets.reduce((s, b) => s + Number(b.spent), 0)

  const budgetMap = Object.fromEntries(budgets.map((b) => [b.category_id, b]))

  return (
    <div className="page">
      <div className="page-header">
        <h2>Orçamentos</h2>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-secondary" onClick={openSuggestions}>
            <Lightbulb size={15} /> Sugestões
          </button>
          <button className="btn btn-primary" onClick={openModal} disabled={available.length === 0}>
            <Plus size={16} /> Novo orçamento
          </button>
        </div>
      </div>

      {budgets.length > 0 && (
        <div className="kpi-grid" style={{ marginBottom: 20 }}>
          <div className="kpi-card">
            <div className="kpi-label">Total orçado/mês</div>
            <div className="kpi-value">{formatCurrency(totalBudget)}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Gasto até agora</div>
            <div className="kpi-value amount-expense">
              {formatCurrency(totalSpent)}
            </div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Saldo disponível</div>
            <div className={`kpi-value ${totalBudget - totalSpent >= 0 ? 'amount-income' : 'amount-expense'}`}>
              {formatCurrency(totalBudget - totalSpent)}
            </div>
          </div>
        </div>
      )}

      <div className="section">
        {budgets.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '32px 0' }}>
            Nenhum orçamento cadastrado. Crie um para acompanhar seus gastos por categoria.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {budgets.map((b) => (
              <div key={b.id} className="budget-row">
                <div className="budget-header">
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ width: 12, height: 12, borderRadius: '50%', background: b.color, flexShrink: 0 }} />
                    <strong style={{ fontSize: 14 }}>{b.name}</strong>
                  </span>
                  <button className="btn btn-icon danger" onClick={() => handleDelete(b.id)}><Trash2 size={14} /></button>
                </div>
                <BudgetBar spent={Number(b.spent)} budget={Number(b.budget)} color={b.color} />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Modal: novo orçamento ─────────────────────── */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Novo orçamento mensal</h3>
              <button className="btn btn-icon" onClick={() => setShowModal(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleSubmit}>
              {error && <p className="form-error">{error}</p>}
              <label className="form-label">
                Categoria
                <select className="form-input" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} required>
                  <option value="">Selecione…</option>
                  {available.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </label>
              <label className="form-label">
                Limite mensal (R$)
                <CurrencyInput className="form-input" value={Number(amount) || 0}
                  onChange={(v) => setAmount(v.toFixed(2))} required autoFocus />
              </label>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancelar</button>
                <button type="submit" className="btn btn-primary" disabled={loading}>{loading ? 'Salvando…' : 'Salvar'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Modal: sugestões ──────────────────────────── */}
      {showSuggestions && (
        <div className="modal-overlay" onClick={() => setShowSuggestions(false)}>
          <div className="modal" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Lightbulb size={18} style={{ color: 'var(--invoice)' }} /> Sugestões de orçamento
              </h3>
              <button className="btn btn-icon" onClick={() => setShowSuggestions(false)}><X size={18} /></button>
            </div>

            <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: '0 0 16px' }}>
              Média de gastos por categoria nos <strong>últimos 3 meses</strong>. Clique em "Aplicar" para definir como orçamento.
            </p>

            {suggestionsLoading ? (
              <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '24px 0' }}>Calculando…</p>
            ) : suggestions.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '24px 0' }}>
                Nenhuma despesa encontrada nos últimos 3 meses.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {suggestions.map((s) => {
                  const existing = budgetMap[s.category_id]
                  const isApplying = applying === s.category_id
                  const maxAvg = Math.max(...suggestions.map((x) => x.avg))
                  const barPct = maxAvg > 0 ? (s.avg / maxAvg) * 100 : 0

                  return (
                    <div key={s.category_id} style={{
                      background: 'var(--surface-2)',
                      borderRadius: 'var(--radius)',
                      padding: '12px 14px',
                      border: '1px solid var(--border)',
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span style={{ width: 10, height: 10, borderRadius: '50%', background: s.color, flexShrink: 0 }} />
                          <span style={{ fontSize: 14, fontWeight: 600 }}>{s.name}</span>
                        </span>
                        <button
                          className="btn btn-primary"
                          style={{ fontSize: 12, padding: '4px 10px' }}
                          disabled={isApplying}
                          onClick={() => applySuggestion(s)}
                        >
                          {isApplying ? '…' : existing ? 'Atualizar' : 'Aplicar'}
                        </button>
                      </div>

                      <div className="bar-track" style={{ marginBottom: 6 }}>
                        <div className="bar-fill" style={{ width: `${barPct}%`, background: s.color }} />
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--text-muted)' }}>
                        <span>
                          Média/mês: <strong style={{ color: 'var(--text)' }}>{formatCurrency(s.avg)}</strong>
                        </span>
                        {existing && (
                          <span>
                            Orçamento atual: <strong style={{ color: 'var(--text)' }}>{formatCurrency(Number(existing.budget))}</strong>
                          </span>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            <div className="modal-footer" style={{ marginTop: 20 }}>
              <button className="btn btn-secondary" onClick={() => setShowSuggestions(false)}>Fechar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
