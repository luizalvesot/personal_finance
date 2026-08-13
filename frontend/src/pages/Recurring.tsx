import { useState, useEffect, type FormEvent } from 'react'
import { Plus, X, Trash2, Pencil, RefreshCcw, CheckCircle2 } from 'lucide-react'
import { getRecurring, createRecurring, updateRecurring, deleteRecurring, generateOne, generateAll } from '../api/recurring'
import { getAccounts } from '../api/accounts'
import { getCreditCards } from '../api/creditCards'
import { getCategories } from '../api/categories'
import { useConfirm } from '../contexts/ConfirmContext'
import { useToast } from '../contexts/ToastContext'
import { useSuccess } from '../contexts/SuccessContext'
import type { RecurringTransaction, Account, CreditCard, Category } from '../types'
import CardChip from '../components/CardChip'
import CurrencyInput from '../components/ui/CurrencyInput'

function formatCurrency(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

interface FormState {
  category_id: string; account_id: string; credit_card_id: string
  use_card: boolean; type: 'income' | 'expense'
  amount: string; description: string; day_of_month: string; active: boolean
}
const emptyForm: FormState = {
  category_id: '', account_id: '', credit_card_id: '', use_card: false,
  type: 'expense', amount: '', description: '', day_of_month: '1', active: true,
}

export default function Recurring() {
  const confirmAction = useConfirm()
  const { notify } = useToast()
  const showSuccess = useSuccess()
  const [recurring, setRecurring] = useState<RecurringTransaction[]>([])
  const [accounts, setAccounts] = useState<Account[]>([])
  const [cards, setCards] = useState<CreditCard[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [showModal, setShowModal] = useState(false)
  const [editing, setEditing] = useState<RecurringTransaction | null>(null)
  const [form, setForm] = useState<FormState>(emptyForm)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [genMsg, setGenMsg] = useState('')

  async function load() {
    const [r, a, c, cat] = await Promise.all([getRecurring(), getAccounts(), getCreditCards(), getCategories()])
    setRecurring(r.data.data)
    setAccounts(a.data.data)
    setCards(c.data.data)
    setCategories(cat.data.data)
  }

  useEffect(() => { load() }, [])

  function openCreate() {
    setEditing(null); setForm(emptyForm); setError(''); setShowModal(true)
  }
  function openEdit(r: RecurringTransaction) {
    setEditing(r)
    setForm({
      category_id: String(r.category_id), use_card: r.credit_card_id != null,
      account_id: r.account_id ? String(r.account_id) : '',
      credit_card_id: r.credit_card_id ? String(r.credit_card_id) : '',
      type: r.type, amount: String(r.amount), description: r.description,
      day_of_month: String(r.day_of_month), active: r.active,
    })
    setError(''); setShowModal(true)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault(); setError(''); setLoading(true)
    try {
      const payload = {
        category_id: Number(form.category_id),
        account_id: !form.use_card && form.account_id ? Number(form.account_id) : null,
        credit_card_id: form.use_card && form.credit_card_id ? Number(form.credit_card_id) : null,
        type: form.type, amount: Number(form.amount), description: form.description,
        day_of_month: Number(form.day_of_month), active: form.active,
      }
      if (editing) await updateRecurring(editing.id, payload)
      else await createRecurring(payload as Parameters<typeof createRecurring>[0])
      setShowModal(false)
      showSuccess(editing ? 'Lançamento recorrente atualizado!' : 'Lançamento recorrente cadastrado!')
      load()
    } catch (err: unknown) {
      const data = (err as { response?: { data?: { message?: string } } })?.response?.data
      setError(data?.message ?? 'Erro ao salvar.')
    } finally {
      setLoading(false)
    }
  }

  async function handleGenerateOne(r: RecurringTransaction) {
    try {
      await generateOne(r.id); load()
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
      notify(msg ?? 'Erro ao gerar transação.', 'error')
    }
  }

  async function handleGenerateAll() {
    setGenerating(true); setGenMsg('')
    try {
      const { data } = await generateAll()
      setGenMsg(`${data.data.generated} transação(ões) gerada(s).`)
      load()
    } catch {
      setGenMsg('Erro ao gerar transações.')
    } finally {
      setGenerating(false)
    }
  }

  async function handleDelete(id: number) {
    if (!(await confirmAction('Excluir este lançamento recorrente?', { danger: true }))) return
    await deleteRecurring(id); load()
  }

  const pending = recurring.filter((r) => r.active && !r.generated_this_month)
  const filteredCategories = categories.filter((c) => c.type === form.type)

  const totalIncome  = recurring.filter((r) => r.active && r.type === 'income').reduce((s, r) => s + Number(r.amount), 0)
  const totalExpense = recurring.filter((r) => r.active && r.type === 'expense').reduce((s, r) => s + Number(r.amount), 0)

  return (
    <div className="page">
      <div className="page-header">
        <h2>Lançamentos recorrentes</h2>
        <button className="btn btn-primary" onClick={openCreate}><Plus size={16} /> Novo recorrente</button>
      </div>

      {pending.length > 0 && (
        <div className="recurring-banner">
          <span><strong>{pending.length}</strong> lançamento(s) recorrente(s) pendente(s) este mês</span>
          <button className="btn btn-primary" onClick={handleGenerateAll} disabled={generating}>
            <RefreshCcw size={15} /> {generating ? 'Gerando…' : 'Gerar todos'}
          </button>
          {genMsg && <span style={{ fontSize: 13, color: 'var(--success)' }}>{genMsg}</span>}
        </div>
      )}

      {recurring.length > 0 && (
        <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
          <div className="kpi-card income" style={{ flex: 1, padding: '14px 18px' }}>
            <div className="kpi-label">Receitas recorrentes / mês</div>
            <div className="kpi-value">{totalIncome.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</div>
          </div>
          <div className="kpi-card expense" style={{ flex: 1, padding: '14px 18px' }}>
            <div className="kpi-label">Despesas recorrentes / mês</div>
            <div className="kpi-value">{totalExpense.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</div>
          </div>
          <div className="kpi-card" style={{ flex: 1, padding: '14px 18px' }}>
            <div className="kpi-label">Saldo recorrente / mês</div>
            <div className={`kpi-value ${totalIncome - totalExpense >= 0 ? 'amount-income' : 'amount-expense'}`}>
              {(totalIncome - totalExpense).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
            </div>
          </div>
        </div>
      )}

      <div className="section">
        {recurring.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '32px 0' }}>
            Nenhum lançamento recorrente. Cadastre contas fixas como aluguel, assinaturas, etc.
          </p>
        ) : (
          <div className="table-wrapper">
            <table className="table">
              <thead>
                <tr>
                  <th>Descrição</th>
                  <th>Categoria</th>
                  <th>Conta / Cartão</th>
                  <th>Dia</th>
                  <th>Valor</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {recurring.map((r) => (
                  <tr key={r.id} style={{ opacity: r.active ? 1 : 0.5 }}>
                    <td>{r.description}</td>
                    <td>
                      {r.category && (
                        <span className="badge" style={{ background: r.category.color }}>{r.category.name}</span>
                      )}
                    </td>
                    <td>
                      {r.credit_card ? (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          <CardChip name={r.credit_card.bank?.name ?? r.credit_card.name} size={22} />
                          {r.credit_card.name}
                        </span>
                      ) : (
                        r.account?.name ?? '—'
                      )}
                    </td>
                    <td>dia {r.day_of_month}</td>
                    <td className={r.type === 'income' ? 'amount-income' : 'amount-expense'}>
                      {r.type === 'expense' ? '− ' : '+ '}{formatCurrency(Number(r.amount))}
                    </td>
                    <td>
                      {!r.active ? (
                        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Inativo</span>
                      ) : r.generated_this_month ? (
                        <span style={{ display: 'flex', alignItems: 'center', gap: 4, color: 'var(--success)', fontSize: 12 }}>
                          <CheckCircle2 size={14} /> Gerado
                        </span>
                      ) : (
                        <button className="btn btn-secondary" style={{ fontSize: 12, padding: '3px 8px' }}
                          onClick={() => handleGenerateOne(r)}>
                          Gerar
                        </button>
                      )}
                    </td>
                    <td className="row-actions">
                      <button className="btn btn-icon" onClick={() => openEdit(r)}><Pencil size={14} /></button>
                      <button className="btn btn-icon danger" onClick={() => handleDelete(r.id)}><Trash2 size={14} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{editing ? 'Editar recorrente' : 'Novo lançamento recorrente'}</h3>
              <button className="btn btn-icon" onClick={() => setShowModal(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleSubmit}>
              {error && <p className="form-error">{error}</p>}
              <label className="form-label">
                Tipo
                <select className="form-input" value={form.type}
                  onChange={(e) => setForm((f) => ({ ...f, type: e.target.value as 'income' | 'expense', category_id: '' }))}>
                  <option value="expense">Despesa</option>
                  <option value="income">Receita</option>
                </select>
              </label>
              <label className="form-label">
                Categoria
                <select className="form-input" value={form.category_id}
                  onChange={(e) => setForm((f) => ({ ...f, category_id: e.target.value }))} required>
                  <option value="">Selecione…</option>
                  {filteredCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </label>
              <label className="form-label checkbox-label">
                <input type="checkbox" checked={form.use_card}
                  onChange={(e) => setForm((f) => ({ ...f, use_card: e.target.checked, account_id: '', credit_card_id: '' }))} />
                Pagar no cartão de crédito
              </label>
              {form.use_card ? (
                <label className="form-label">
                  Cartão
                  <select className="form-input" value={form.credit_card_id}
                    onChange={(e) => setForm((f) => ({ ...f, credit_card_id: e.target.value }))} required>
                    <option value="">Selecione…</option>
                    {cards.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </label>
              ) : (
                <label className="form-label">
                  Conta
                  <select className="form-input" value={form.account_id}
                    onChange={(e) => setForm((f) => ({ ...f, account_id: e.target.value }))} required>
                    <option value="">Selecione…</option>
                    {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                  </select>
                </label>
              )}
              <label className="form-label">
                Valor (R$)
                <CurrencyInput className="form-input" value={Number(form.amount) || 0}
                  onChange={(v) => setForm((f) => ({ ...f, amount: v.toFixed(2) }))} required />
              </label>
              <label className="form-label">
                Descrição
                <input className="form-input" type="text" value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} required />
              </label>
              <label className="form-label">
                Dia do mês (1–28)
                <input className="form-input" type="number" min="1" max="28" value={form.day_of_month}
                  onChange={(e) => setForm((f) => ({ ...f, day_of_month: e.target.value }))} required />
              </label>
              <label className="form-label checkbox-label">
                <input type="checkbox" checked={form.active}
                  onChange={(e) => setForm((f) => ({ ...f, active: e.target.checked }))} />
                Ativo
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
