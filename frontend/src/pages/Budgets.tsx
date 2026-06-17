import { useState, useEffect, type FormEvent } from 'react'
import { Trash2, Plus, X } from 'lucide-react'
import { getBudgets, upsertBudget, deleteBudget } from '../api/budgets'
import { getCategories } from '../api/categories'
import type { BudgetStatus, Category } from '../types'

function formatCurrency(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function BudgetBar({ spent, budget, color }: { spent: number; budget: number; color: string }) {
  const pct = budget > 0 ? Math.min((spent / budget) * 100, 100) : 0
  const barColor = pct >= 100 ? '#ef4444' : pct >= 80 ? '#f59e0b' : color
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

export default function Budgets() {
  const [budgets, setBudgets] = useState<BudgetStatus[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [showModal, setShowModal] = useState(false)
  const [categoryId, setCategoryId] = useState('')
  const [amount, setAmount] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function load() {
    const [b, c] = await Promise.all([getBudgets(), getCategories()])
    setBudgets(b.data.data)
    setCategories(c.data.data)
  }

  useEffect(() => { load() }, [])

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
      load()
    } catch {
      setError('Erro ao salvar orçamento.')
    } finally {
      setLoading(false)
    }
  }

  async function handleDelete(id: number) {
    if (!confirm('Remover este orçamento?')) return
    await deleteBudget(id)
    load()
  }

  const totalBudget = budgets.reduce((s, b) => s + Number(b.budget), 0)
  const totalSpent = budgets.reduce((s, b) => s + Number(b.spent), 0)

  return (
    <div className="page">
      <div className="page-header">
        <h2>Orçamentos</h2>
        <button className="btn btn-primary" onClick={openModal} disabled={available.length === 0}>
          <Plus size={16} /> Novo orçamento
        </button>
      </div>

      {budgets.length > 0 && (
        <div className="kpi-grid" style={{ marginBottom: 20 }}>
          <div className="kpi-card">
            <div className="kpi-label">Total orçado/mês</div>
            <div className="kpi-value">{formatCurrency(totalBudget)}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Gasto até agora</div>
            <div className={`kpi-value ${totalSpent > totalBudget ? 'amount-expense' : 'amount-income'}`}>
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
                <input className="form-input" type="number" step="0.01" min="0.01" value={amount}
                  onChange={(e) => setAmount(e.target.value)} required autoFocus />
              </label>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancelar</button>
                <button type="submit" className="btn btn-primary" disabled={loading}>{loading ? 'Salvando…' : 'Salvar'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
