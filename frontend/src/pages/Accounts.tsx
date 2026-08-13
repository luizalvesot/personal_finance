import { useState, useEffect, type FormEvent } from 'react'
import { Pencil, Trash2, Plus, X, ArrowLeftRight } from 'lucide-react'
import { getAccounts, createAccount, updateAccount, deleteAccount } from '../api/accounts'
import { getBanks } from '../api/banks'
import { getTransfers, createTransfer, deleteTransfer } from '../api/transfers'
import { useConfirm } from '../contexts/ConfirmContext'
import { useSuccess } from '../contexts/SuccessContext'
import type { Account, Bank, Transfer } from '../types'
import CurrencyInput from '../components/ui/CurrencyInput'

const ACCOUNT_TYPES = ['checking', 'savings', 'cash', 'investment']
const TYPE_LABELS: Record<string, string> = {
  checking: 'Conta Corrente',
  savings: 'Poupança',
  cash: 'Dinheiro',
  investment: 'Investimento',
}

interface AccountForm {
  bank_id: string
  name: string
  type: string
  initial_balance: string
}

interface TransferForm {
  from_account_id: string
  to_account_id: string
  amount: string
  description: string
  transfer_date: string
}

const emptyAccount: AccountForm = { bank_id: '', name: '', type: 'checking', initial_balance: '0' }
const today = new Date().toISOString().slice(0, 10)

function formatCurrency(v: number | string) {
  return Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

export default function Accounts() {
  const confirmAction = useConfirm()
  const showSuccess = useSuccess()
  const [accounts, setAccounts] = useState<Account[]>([])
  const [banks, setBanks] = useState<Bank[]>([])
  const [transfers, setTransfers] = useState<Transfer[]>([])

  const [showModal, setShowModal] = useState(false)
  const [editing, setEditing] = useState<Account | null>(null)
  const [form, setForm] = useState<AccountForm>(emptyAccount)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const [showTransferModal, setShowTransferModal] = useState(false)
  const [transferForm, setTransferForm] = useState<TransferForm>({
    from_account_id: '', to_account_id: '', amount: '', description: '', transfer_date: today,
  })
  const [transferError, setTransferError] = useState('')
  const [transferLoading, setTransferLoading] = useState(false)

  async function load() {
    const [accRes, bankRes, trfRes] = await Promise.all([getAccounts(), getBanks(), getTransfers()])
    setAccounts(accRes.data.data)
    setBanks(bankRes.data.data)
    setTransfers(trfRes.data.data)
  }

  useEffect(() => { load() }, [])

  function openCreate() {
    setEditing(null); setForm(emptyAccount); setError(''); setShowModal(true)
  }

  function openEdit(acc: Account) {
    setEditing(acc)
    setForm({
      bank_id: String(acc.bank_id),
      name: acc.name,
      type: acc.type,
      initial_balance: String(acc.initial_balance),
    })
    setError(''); setShowModal(true)
  }

  async function handleDelete(id: number) {
    if (!(await confirmAction('Excluir esta conta?', { danger: true }))) return
    await deleteAccount(id)
    load()
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault(); setError(''); setLoading(true)
    try {
      const payload = {
        bank_id: Number(form.bank_id),
        name: form.name,
        type: form.type,
        initial_balance: Number(form.initial_balance),
      }
      if (editing) await updateAccount(editing.id, payload)
      else await createAccount(payload)
      setShowModal(false)
      showSuccess(editing ? 'Conta atualizada!' : 'Conta cadastrada!')
      load()
    } catch (err: unknown) {
      const data = (err as { response?: { data?: { errors?: Record<string, string[]>; message?: string } } })?.response?.data
      if (data?.errors) setError(Object.values(data.errors).flat().join(' '))
      else setError(data?.message ?? 'Erro ao salvar.')
    } finally { setLoading(false) }
  }

  function fieldAccount(key: keyof AccountForm) {
    return (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setForm((f) => ({ ...f, [key]: e.target.value }))
  }

  function openTransfer() {
    setTransferForm({
      from_account_id: accounts[0]?.id.toString() ?? '',
      to_account_id: accounts[1]?.id.toString() ?? '',
      amount: '',
      description: '',
      transfer_date: today,
    })
    setTransferError(''); setShowTransferModal(true)
  }

  async function handleDeleteTransfer(id: number) {
    if (!(await confirmAction('Excluir esta transferência? O saldo das contas será ajustado.', { danger: true }))) return
    await deleteTransfer(id)
    load()
  }

  async function handleTransferSubmit(e: FormEvent) {
    e.preventDefault(); setTransferError(''); setTransferLoading(true)
    try {
      await createTransfer({
        from_account_id: Number(transferForm.from_account_id),
        to_account_id: Number(transferForm.to_account_id),
        amount: Number(transferForm.amount),
        description: transferForm.description || undefined,
        transfer_date: transferForm.transfer_date,
      })
      setShowTransferModal(false)
      showSuccess('Transferência realizada!')
      load()
    } catch (err: unknown) {
      const data = (err as { response?: { data?: { errors?: Record<string, string[]>; message?: string } } })?.response?.data
      if (data?.errors) setTransferError(Object.values(data.errors).flat().join(' '))
      else setTransferError(data?.message ?? 'Erro ao registrar transferência.')
    } finally { setTransferLoading(false) }
  }

  function fieldTransfer(key: keyof TransferForm) {
    return (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setTransferForm((f) => ({ ...f, [key]: e.target.value }))
  }

  return (
    <div className="page">
      <div className="page-header">
        <h2>Contas</h2>
        <div style={{ display: 'flex', gap: 8 }}>
          {accounts.length >= 2 && (
            <button className="btn btn-secondary" onClick={openTransfer}>
              <ArrowLeftRight size={15} /> Transferir
            </button>
          )}
          <button className="btn btn-primary" onClick={openCreate}>
            <Plus size={16} /> Nova conta
          </button>
        </div>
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

      {/* ── Histórico de transferências ────────────────── */}
      {transfers.length > 0 && (
        <div className="section" style={{ marginTop: 28 }}>
          <h3 className="section-title">Transferências entre contas</h3>
          <div className="table-wrapper">
            <table className="table">
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Descrição</th>
                  <th>De</th>
                  <th>Para</th>
                  <th>Valor</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {transfers.map((t) => (
                  <tr key={t.id}>
                    <td>{t.transfer_date.slice(8, 10)}/{t.transfer_date.slice(5, 7)}/{t.transfer_date.slice(0, 4)}</td>
                    <td>{t.description ?? '—'}</td>
                    <td>{t.from_account}</td>
                    <td>{t.to_account}</td>
                    <td className="amount-expense">− {formatCurrency(t.amount)}</td>
                    <td className="row-actions">
                      <button className="btn btn-icon danger" title="Excluir transferência"
                        onClick={() => handleDeleteTransfer(t.id)}>
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── Modal: criar/editar conta ─────────────────── */}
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
                <select className="form-input" value={form.bank_id} onChange={fieldAccount('bank_id')} required>
                  <option value="">Selecione…</option>
                  {banks.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </label>
              <label className="form-label">
                Nome
                <input className="form-input" type="text" value={form.name} onChange={fieldAccount('name')} required />
              </label>
              <label className="form-label">
                Tipo
                <select className="form-input" value={form.type} onChange={fieldAccount('type')}>
                  {ACCOUNT_TYPES.map((t) => <option key={t} value={t}>{TYPE_LABELS[t]}</option>)}
                </select>
              </label>
              <label className="form-label">
                Saldo inicial (R$)
                <CurrencyInput className="form-input" value={Number(form.initial_balance) || 0}
                  onChange={(v) => setForm((f) => ({ ...f, initial_balance: v.toFixed(2) }))} required />
              </label>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancelar</button>
                <button type="submit" className="btn btn-primary" disabled={loading}>{loading ? 'Salvando…' : 'Salvar'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Modal: transferência ──────────────────────── */}
      {showTransferModal && (
        <div className="modal-overlay" onClick={() => setShowTransferModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Transferência entre contas</h3>
              <button className="btn btn-icon" onClick={() => setShowTransferModal(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleTransferSubmit}>
              {transferError && <p className="form-error">{transferError}</p>}
              <label className="form-label">
                Conta de origem
                <select className="form-input" value={transferForm.from_account_id}
                  onChange={fieldTransfer('from_account_id')} required>
                  <option value="">Selecione…</option>
                  {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
              </label>
              <label className="form-label">
                Conta de destino
                <select className="form-input" value={transferForm.to_account_id}
                  onChange={fieldTransfer('to_account_id')} required>
                  <option value="">Selecione…</option>
                  {accounts
                    .filter((a) => String(a.id) !== transferForm.from_account_id)
                    .map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
              </label>
              <label className="form-label">
                Valor (R$)
                <CurrencyInput className="form-input" value={Number(transferForm.amount) || 0}
                  onChange={(v) => setTransferForm((f) => ({ ...f, amount: v.toFixed(2) }))} required />
              </label>
              <label className="form-label">
                Descrição (opcional)
                <input className="form-input" type="text" value={transferForm.description}
                  onChange={fieldTransfer('description')} placeholder="Ex.: Reserva de emergência" />
              </label>
              <label className="form-label">
                Data
                <input className="form-input" type="date" value={transferForm.transfer_date}
                  onChange={fieldTransfer('transfer_date')} required />
              </label>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowTransferModal(false)}>Cancelar</button>
                <button type="submit" className="btn btn-primary" disabled={transferLoading}>
                  {transferLoading ? 'Transferindo…' : 'Confirmar transferência'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
