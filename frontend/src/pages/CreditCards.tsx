import { useState, useEffect, type FormEvent } from 'react'
import { Pencil, Trash2, Plus, X } from 'lucide-react'
import { getCreditCards, createCreditCard, updateCreditCard, deleteCreditCard } from '../api/creditCards'
import { getBanks } from '../api/banks'
import { useConfirm } from '../contexts/ConfirmContext'
import { useSuccess } from '../contexts/SuccessContext'
import type { CreditCard, Bank } from '../types'
import CardChip from '../components/CardChip'
import CurrencyInput from '../components/ui/CurrencyInput'

interface FormState {
  bank_id: string
  name: string
  limit: string
  closing_day: string
  due_day: string
}

const empty: FormState = { bank_id: '', name: '', limit: '', closing_day: '10', due_day: '20' }

export default function CreditCards() {
  const confirmAction = useConfirm()
  const showSuccess = useSuccess()
  const [cards, setCards] = useState<CreditCard[]>([])
  const [banks, setBanks] = useState<Bank[]>([])
  const [showModal, setShowModal] = useState(false)
  const [editing, setEditing] = useState<CreditCard | null>(null)
  const [form, setForm] = useState<FormState>(empty)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function load() {
    const [cardRes, bankRes] = await Promise.all([getCreditCards(), getBanks()])
    setCards(cardRes.data.data)
    setBanks(bankRes.data.data)
  }

  useEffect(() => { load() }, [])

  function openCreate() {
    setEditing(null)
    setForm(empty)
    setError('')
    setShowModal(true)
  }

  function openEdit(card: CreditCard) {
    setEditing(card)
    setForm({
      bank_id: String(card.bank_id),
      name: card.name,
      limit: String(card.limit),
      closing_day: String(card.closing_day),
      due_day: String(card.due_day),
    })
    setError('')
    setShowModal(true)
  }

  async function handleDelete(id: number) {
    if (!(await confirmAction('Excluir este cartão?', { danger: true }))) return
    await deleteCreditCard(id)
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
        limit: Number(form.limit),
        closing_day: Number(form.closing_day),
        due_day: Number(form.due_day),
      }
      if (editing) await updateCreditCard(editing.id, payload)
      else await createCreditCard(payload)
      setShowModal(false)
      showSuccess(editing ? 'Cartão atualizado!' : 'Cartão cadastrado!')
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

  const days = Array.from({ length: 28 }, (_, i) => i + 1)

  return (
    <div className="page">
      <div className="page-header">
        <h2>Cartões de Crédito</h2>
        <button className="btn btn-primary" onClick={openCreate}><Plus size={16} /> Novo cartão</button>
      </div>

      <div className="card-grid">
        {cards.map((card) => (
          <div key={card.id} className="card">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
              <CardChip name={card.bank?.name ?? card.name} size={34} />
              <div>
                <div className="card-title" style={{ marginBottom: 0 }}>{card.name}</div>
                <div className="card-sub">{card.bank?.name}</div>
              </div>
            </div>
            <div className="card-amount">Limite: R$ {Number(card.limit).toFixed(2)}</div>
            <div className="card-sub">Fecha dia {card.closing_day} · Vence dia {card.due_day}</div>
            <div className="card-actions">
              <button className="btn btn-icon" onClick={() => openEdit(card)}><Pencil size={16} /></button>
              <button className="btn btn-icon danger" onClick={() => handleDelete(card.id)}><Trash2 size={16} /></button>
            </div>
          </div>
        ))}
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{editing ? 'Editar cartão' : 'Novo cartão'}</h3>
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
                Limite (R$)
                <CurrencyInput className="form-input" value={Number(form.limit) || 0}
                  onChange={(v) => setForm((f) => ({ ...f, limit: v.toFixed(2) }))} required />
              </label>
              <label className="form-label">
                Dia de fechamento
                <select className="form-input" value={form.closing_day} onChange={field('closing_day')}>
                  {days.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </label>
              <label className="form-label">
                Dia de vencimento
                <select className="form-input" value={form.due_day} onChange={field('due_day')}>
                  {days.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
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
