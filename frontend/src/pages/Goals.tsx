import { useState, useEffect, type FormEvent } from 'react'
import { Plus, X, Pencil, Trash2 } from 'lucide-react'
import { getGoals, createGoal, updateGoal, deleteGoal } from '../api/goals'
import { useConfirm } from '../contexts/ConfirmContext'
import { useSuccess } from '../contexts/SuccessContext'
import type { Goal } from '../types'
import CurrencyInput from '../components/ui/CurrencyInput'

function formatCurrency(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function formatDate(d: string | null) {
  if (!d) return null
  const [y, m, day] = d.split('-')
  return `${day}/${m}/${y}`
}

function monthsUntil(dateStr: string | null): number | null {
  if (!dateStr) return null
  const target = new Date(dateStr)
  const now = new Date()
  const months = (target.getFullYear() - now.getFullYear()) * 12 + (target.getMonth() - now.getMonth())
  return Math.max(0, months)
}

interface FormState { name: string; target_amount: string; saved_amount: string; target_date: string }
const emptyForm: FormState = { name: '', target_amount: '', saved_amount: '0', target_date: '' }

export default function Goals() {
  const confirmAction = useConfirm()
  const showSuccess = useSuccess()
  const [goals, setGoals] = useState<Goal[]>([])
  const [showModal, setShowModal] = useState(false)
  const [editing, setEditing] = useState<Goal | null>(null)
  const [form, setForm] = useState<FormState>(emptyForm)
  const [updatingId, setUpdatingId] = useState<number | null>(null)
  const [depositAmount, setDepositAmount] = useState<Record<number, string>>({})
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function load() {
    const res = await getGoals()
    setGoals(res.data.data)
  }

  useEffect(() => { load() }, [])

  function openCreate() {
    setEditing(null); setForm(emptyForm); setError(''); setShowModal(true)
  }
  function openEdit(g: Goal) {
    setEditing(g)
    setForm({ name: g.name, target_amount: g.target_amount, saved_amount: g.saved_amount, target_date: g.target_date?.slice(0, 10) ?? '' })
    setError(''); setShowModal(true)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault(); setError(''); setLoading(true)
    try {
      const payload = {
        name: form.name,
        target_amount: Number(form.target_amount),
        saved_amount: Number(form.saved_amount),
        target_date: form.target_date || null,
      }
      if (editing) await updateGoal(editing.id, payload)
      else await createGoal(payload)
      setShowModal(false)
      showSuccess(editing ? 'Meta atualizada!' : 'Meta cadastrada!')
      load()
    } catch {
      setError('Erro ao salvar meta.')
    } finally {
      setLoading(false)
    }
  }

  async function handleDeposit(goal: Goal) {
    const val = Number(depositAmount[goal.id] ?? 0)
    if (!val || val <= 0) return
    await updateGoal(goal.id, { saved_amount: Number(goal.saved_amount) + val })
    setDepositAmount((prev) => ({ ...prev, [goal.id]: '' }))
    setUpdatingId(null)
    showSuccess('Aporte registrado!')
    load()
  }

  async function handleDelete(id: number) {
    if (!(await confirmAction('Excluir esta meta?', { danger: true }))) return
    await deleteGoal(id); load()
  }

  return (
    <div className="page">
      <div className="page-header">
        <h2>Metas financeiras</h2>
        <button className="btn btn-primary" onClick={openCreate}><Plus size={16} /> Nova meta</button>
      </div>

      {goals.length === 0 ? (
        <div className="section" style={{ textAlign: 'center', padding: '48px 0' }}>
          <p style={{ color: 'var(--text-muted)' }}>Nenhuma meta cadastrada. Defina um objetivo financeiro!</p>
        </div>
      ) : (
        <div className="goals-grid">
          {goals.map((g) => {
            const target = Number(g.target_amount)
            const saved = Number(g.saved_amount)
            const pct = target > 0 ? Math.min((saved / target) * 100, 100) : 0
            const remaining = target - saved
            const months = monthsUntil(g.target_date)
            const monthlyNeeded = months && months > 0 && remaining > 0 ? remaining / months : null

            return (
              <div key={g.id} className="goal-card">
                <div className="goal-header">
                  <h3 className="goal-name">{g.name}</h3>
                  <div style={{ display: 'flex', gap: 4 }}>
                    <button className="btn btn-icon" onClick={() => openEdit(g)}><Pencil size={14} /></button>
                    <button className="btn btn-icon danger" onClick={() => handleDelete(g.id)}><Trash2 size={14} /></button>
                  </div>
                </div>

                <div className="goal-progress-wrap">
                  <div className="goal-progress-bar">
                    <div className="goal-progress-fill" style={{ width: `${pct}%`, background: pct >= 100 ? 'var(--success)' : 'var(--brand)' }} />
                  </div>
                  <span className="goal-pct">{pct.toFixed(0)}%</span>
                </div>

                <div className="goal-amounts">
                  <span className="amount-income">{formatCurrency(saved)}</span>
                  <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>de {formatCurrency(target)}</span>
                </div>

                {pct < 100 && (
                  <div className="goal-meta">
                    {g.target_date && <span>Prazo: {formatDate(g.target_date)}</span>}
                    {monthlyNeeded && <span>Poupar {formatCurrency(monthlyNeeded)}/mês</span>}
                    {remaining > 0 && <span>Faltam {formatCurrency(remaining)}</span>}
                  </div>
                )}
                {pct >= 100 && <p style={{ color: 'var(--success)', fontWeight: 600, fontSize: 13, marginTop: 4 }}>Meta atingida! 🎉</p>}

                {updatingId === g.id ? (
                  <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
                    <CurrencyInput
                      className="form-input"
                      placeholder="Valor depositado"
                      value={Number(depositAmount[g.id]) || 0}
                      onChange={(v) => setDepositAmount((p) => ({ ...p, [g.id]: v.toFixed(2) }))}
                      style={{ flex: 1 }}
                    />
                    <button className="btn btn-primary" onClick={() => handleDeposit(g)}>OK</button>
                    <button className="btn btn-secondary" onClick={() => setUpdatingId(null)}>✕</button>
                  </div>
                ) : (
                  pct < 100 && (
                    <button className="btn btn-secondary" style={{ marginTop: 10, width: '100%' }}
                      onClick={() => setUpdatingId(g.id)}>
                      + Registrar aporte
                    </button>
                  )
                )}
              </div>
            )
          })}
        </div>
      )}

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{editing ? 'Editar meta' : 'Nova meta'}</h3>
              <button className="btn btn-icon" onClick={() => setShowModal(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleSubmit}>
              {error && <p className="form-error">{error}</p>}
              <label className="form-label">
                Nome da meta
                <input className="form-input" type="text" value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required autoFocus />
              </label>
              <label className="form-label">
                Valor alvo (R$)
                <CurrencyInput className="form-input" value={Number(form.target_amount) || 0}
                  onChange={(v) => setForm((f) => ({ ...f, target_amount: v.toFixed(2) }))} required />
              </label>
              <label className="form-label">
                Já guardado (R$)
                <CurrencyInput className="form-input" value={Number(form.saved_amount) || 0}
                  onChange={(v) => setForm((f) => ({ ...f, saved_amount: v.toFixed(2) }))} />
              </label>
              <label className="form-label">
                Prazo (opcional)
                <input className="form-input" type="date" value={form.target_date}
                  onChange={(e) => setForm((f) => ({ ...f, target_date: e.target.value }))} />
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
