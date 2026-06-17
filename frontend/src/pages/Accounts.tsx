import { useState, useEffect, type FormEvent } from 'react'
import { Pencil, Trash2, Plus, X } from 'lucide-react'
import { getAccounts, createAccount, updateAccount, deleteAccount } from '../api/accounts'
import { getBanks } from '../api/banks'
import type { Account, Bank } from '../types'

const ACCOUNT_TYPES = ['checking', 'savings', 'cash', 'investment']
const TYPE_LABELS: Record<string, string> = {
  checking: 'Conta Corrente',
  savings: 'Poupança',
  cash: 'Dinheiro',
  investment: 'Investimento',
}

interface FormState {
  bank_id: string
  name: string
  type: string
  initial_balance: string
}

const empty: FormState = { bank_id: '', name: '', type: 'checking', initial_balance: '0' }

export default function Accounts() {
  const [accounts, setAccounts] = useState<Account[]>([])
  const [banks, setBanks] = useState<Bank[]>([])
  const [showModal, setShowModal] = useState(false)
  const [editing, setEditing] = useState<Account | null>(null)
  const [form, setForm] = useState<FormState>(empty)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function load() {
    const [accRes, bankRes] = await Promise.all([getAccounts(), getBanks()])
    setAccounts(accRes.data.data)
    setBanks(bankRes.data.data)
  }

  useEffect(() => { load() }, [])

  function openCreate() {
    setEditing(null)
    setForm(empty)
    setError('')
    setShowModal(true)
  }

  function openEdit(acc: Account) {
    setEditing(acc)
    setForm({
      bank_id: String(acc.bank_id),
      name: acc.name,
      type: acc.type,
      initial_balance: String(acc.initial_balance),
    })
    setError('')
    setShowModal(true)
  }

  async function handleDelete(id: number) {
    if (!confirm('Excluir esta conta?')) return
    await deleteAccount(id)
    load()
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const payload = {
        bank_id: Number(form.bank_id),
        name: form.name,
        type: form.type,
        initial_balance: Number(form.initial_balance),
      }
      if (editing) {
        await updateAccount(editing.id, payload)
      } else {
        await createAccount(payload)
      }
      setShowModal(false)
      load()
    } catch (err: unknown) {
      const data = (err as { response?: { data?: { errors?: Record<string, string[]>; message?: string } } })?.response?.data
      if (data?.errors) setError(Object.values(data.errors).flat().join(' '))
      else setError(data?.message ?? 'Erro ao salvar.')
    } finally {
      setLoading(false)
    }
  }

  function field(key: keyof FormState) {
    return (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setForm((f) => ({ ...f, [key]: e.target.value }))
  }

  return (
    <div className="page">
      <div className="page-header">
        <h2>Contas</h2>
        <button className="btn btn-primary" onClick={openCreate}><Plus size={16} /> Nova conta</button>
      </div>

      <div className="card-grid">
        {accounts.map((acc) => (
          <div key={acc.id} className="card">
            <div className="card-title">{acc.name}</div>
            <div className="card-sub">{acc.bank?.name} · {TYPE_LABELS[acc.type] ?? acc.type}</div>
            <div className="card-amount">R$ {Number(acc.initial_balance).toFixed(2)}</div>
            <div className="card-actions">
              <button className="btn btn-icon" onClick={() => openEdit(acc)}><Pencil size={16} /></button>
              <button className="btn btn-icon danger" onClick={() => handleDelete(acc.id)}><Trash2 size={16} /></button>
            </div>
          </div>
        ))}
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{editing ? 'Editar conta' : 'Nova conta'}</h3>
              <button className="btn btn-icon" onClick={() => setShowModal(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleSubmit}>
              {error && <p className="form-error">{error}</p>}
              <label className="form-label">
                Banco
                <select className="form-input" value={form.bank_id} onChange={field('bank_id')} required>
                  <option value="">Selecione…</option>
                  {banks.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </label>
              <label className="form-label">
                Nome
                <input className="form-input" type="text" value={form.name} onChange={field('name')} required />
              </label>
              <label className="form-label">
                Tipo
                <select className="form-input" value={form.type} onChange={field('type')}>
                  {ACCOUNT_TYPES.map((t) => <option key={t} value={t}>{TYPE_LABELS[t]}</option>)}
                </select>
              </label>
              <label className="form-label">
                Saldo inicial (R$)
                <input className="form-input" type="number" step="0.01" min="0" value={form.initial_balance} onChange={field('initial_balance')} required />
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
