import { useState, useEffect, useRef, type FormEvent } from 'react'
import { Pencil, Trash2, Plus, X, ChevronDown, ChevronRight, Sparkles, SlidersHorizontal, ArrowUp, ArrowDown, ArrowUpDown, Repeat, Loader2, Download, Paperclip } from 'lucide-react'
import { getTransactions, getTransactionsPage, createTransaction, updateTransaction, deleteTransaction, suggestCategory, uploadReceipt, deleteReceipt, getReceipt } from '../api/transactions'
import { getAccounts } from '../api/accounts'
import { getCreditCards } from '../api/creditCards'
import { getCategories } from '../api/categories'
import { useConfirm } from '../contexts/ConfirmContext'
import { useSuccess } from '../contexts/SuccessContext'
import type { Transaction, Account, CreditCard, Category } from '../types'
import CardChip from '../components/CardChip'
import CurrencyInput from '../components/ui/CurrencyInput'

interface FormState {
  type: 'income' | 'expense'
  category_id: string
  account_id: string
  credit_card_id: string
  use_card: boolean
  payment_mode: 'avista' | 'parcelado'
  installments: string
  amount: string
  description: string
  transaction_date: string
}

type SortCol = 'date' | 'description' | 'category' | 'account' | 'amount'

const PAGE_SIZE = 100

const today = new Date().toISOString().slice(0, 10)
const empty: FormState = {
  type: 'expense',
  category_id: '',
  account_id: '',
  credit_card_id: '',
  use_card: false,
  payment_mode: 'avista',
  installments: '2',
  amount: '',
  description: '',
  transaction_date: today,
}

function formatCurrency(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

export default function Transactions() {
  const confirmAction = useConfirm()
  const showSuccess = useSuccess()
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [accounts, setAccounts] = useState<Account[]>([])
  const [cards, setCards] = useState<CreditCard[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [showModal, setShowModal] = useState(false)
  const [editing, setEditing] = useState<Transaction | null>(null)
  const [form, setForm] = useState<FormState>(empty)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [uploadingReceipt, setUploadingReceipt] = useState(false)
  const [loadingReceipt, setLoadingReceipt] = useState(false)
  const [receiptPreview, setReceiptPreview] = useState<{ url: string; mime: string; name: string } | null>(null)

  // Filters
  const [showFilters, setShowFilters] = useState(false)
  const [filterType, setFilterType] = useState('')
  const [filterPeriod, setFilterPeriod] = useState('')
  const [filterCategory, setFilterCategory] = useState('')
  const [filterAccountCard, setFilterAccountCard] = useState('')

  // Sorting
  const [sortCol, setSortCol] = useState<SortCol>('date')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')

  // Paginação (só se aplica quando não há filtro de período — aí a lista é potencialmente ilimitada)
  const [page, setPage] = useState(1)
  const [lastPage, setLastPage] = useState(1)
  const [loadingMore, setLoadingMore] = useState(false)

  const [suggestion, setSuggestion] = useState<{ id: number; name: string } | null>(null)
  const suggestTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  function buildParams(): Record<string, string> {
    const params: Record<string, string> = { sort: sortCol, dir: sortDir }
    if (filterType) params.type = filterType
    if (filterPeriod) params.period = filterPeriod
    if (filterCategory) params.category_id = filterCategory
    if (filterAccountCard) {
      const [kind, id] = filterAccountCard.split(':')
      if (kind === 'account') params.account_id = id
      else if (kind === 'card') params.credit_card_id = id
    }
    return params
  }

  async function loadMeta() {
    const [accRes, cardRes, catRes] = await Promise.all([getAccounts(), getCreditCards(), getCategories()])
    setAccounts(accRes.data.data)
    setCards(cardRes.data.data)
    setCategories(catRes.data.data)
  }

  async function loadTransactions() {
    const params = buildParams()
    if (filterPeriod) {
      // Um único mês nunca cresce sem limite — carrega tudo de uma vez, sem paginar.
      const res = await getTransactions(params as Parameters<typeof getTransactions>[0])
      setTransactions(res.data.data)
      setPage(1)
      setLastPage(1)
      return
    }
    const res = await getTransactionsPage(1, PAGE_SIZE, params as Parameters<typeof getTransactionsPage>[2])
    setTransactions(res.data.data)
    setPage(res.data.meta.current_page)
    setLastPage(res.data.meta.last_page)
  }

  async function loadMore() {
    if (page >= lastPage || loadingMore) return
    setLoadingMore(true)
    try {
      const res = await getTransactionsPage(page + 1, PAGE_SIZE, buildParams() as Parameters<typeof getTransactionsPage>[2])
      setTransactions((prev) => [...prev, ...res.data.data])
      setPage(res.data.meta.current_page)
      setLastPage(res.data.meta.last_page)
    } finally {
      setLoadingMore(false)
    }
  }

  useEffect(() => { loadMeta() }, [])
  useEffect(() => { loadTransactions() }, [filterType, filterPeriod, filterCategory, filterAccountCard, sortCol, sortDir])

  function handleExportCsv() {
    const params = buildParams()
    delete params.sort
    delete params.dir
    const query = new URLSearchParams(params).toString()
    window.location.href = `/api/transactions/export${query ? `?${query}` : ''}`
  }

  function handleDescriptionChange(value: string) {
    setForm((f) => ({ ...f, description: value }))
    setSuggestion(null)
    if (suggestTimer.current) clearTimeout(suggestTimer.current)
    if (value.length >= 3) {
      suggestTimer.current = setTimeout(async () => {
        try {
          const res = await suggestCategory(value, form.type)
          if (res.data.data) setSuggestion(res.data.data)
        } catch { /* ignore */ }
      }, 500)
    }
  }

  function applySuggestion() {
    if (!suggestion) return
    setForm((f) => ({ ...f, category_id: String(suggestion.id) }))
    setSuggestion(null)
  }

  function openCreate() { setEditing(null); setForm(empty); setSuggestion(null); setError(''); setShowModal(true) }

  function openEdit(tx: Transaction) {
    setEditing(tx); setSuggestion(null)
    setForm({
      type: tx.type,
      category_id: String(tx.category_id),
      account_id: tx.account_id ? String(tx.account_id) : '',
      credit_card_id: tx.credit_card_id ? String(tx.credit_card_id) : '',
      use_card: tx.credit_card_id != null,
      payment_mode: 'avista',
      installments: '2',
      amount: String(tx.amount),
      description: tx.description,
      transaction_date: tx.transaction_date.slice(0, 10),
    })
    setError('')
    setShowModal(true)
  }

  async function handleDelete(id: number) {
    if (!(await confirmAction('Excluir esta transação?', { danger: true }))) return
    await deleteTransaction(id)
    loadTransactions()
  }

  async function handleReceiptChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file || !editing) return
    setUploadingReceipt(true)
    setError('')
    try {
      const { data } = await uploadReceipt(editing.id, file)
      setEditing((prev) => prev ? { ...prev, has_receipt: data.data.has_receipt, receipt_original_name: data.data.receipt_original_name } : prev)
      loadTransactions()
    } catch (err: unknown) {
      const errData = (err as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } })?.response?.data
      setError(errData?.errors ? Object.values(errData.errors).flat().join(' ') : (errData?.message ?? 'Erro ao enviar comprovante.'))
    } finally {
      setUploadingReceipt(false)
      e.target.value = ''
    }
  }

  async function handleRemoveReceipt() {
    if (!editing) return
    if (!(await confirmAction('Remover o comprovante desta transação?', { danger: true }))) return
    await deleteReceipt(editing.id)
    setEditing((prev) => prev ? { ...prev, has_receipt: false, receipt_original_name: null } : prev)
    loadTransactions()
  }

  async function handleViewReceipt() {
    if (!editing) return
    setLoadingReceipt(true)
    setError('')
    try {
      const response = await getReceipt(editing.id)
      const mime = response.data.type || 'application/octet-stream'
      const url = URL.createObjectURL(response.data)
      setReceiptPreview({ url, mime, name: editing.receipt_original_name ?? 'Comprovante' })
    } catch {
      setError('Erro ao carregar o comprovante.')
    } finally {
      setLoadingReceipt(false)
    }
  }

  function closeReceiptPreview() {
    if (receiptPreview) URL.revokeObjectURL(receiptPreview.url)
    setReceiptPreview(null)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const isParcelado = form.use_card && form.type === 'expense' && form.payment_mode === 'parcelado'
      const payload = {
        type: form.type,
        category_id: Number(form.category_id),
        account_id: !form.use_card && form.account_id ? Number(form.account_id) : null,
        credit_card_id: form.use_card && form.credit_card_id ? Number(form.credit_card_id) : null,
        amount: Number(form.amount),
        description: form.description,
        transaction_date: form.transaction_date,
        ...(isParcelado ? { installments: Number(form.installments) } : {}),
      }
      if (editing) await updateTransaction(editing.id, payload)
      else await createTransaction(payload as Parameters<typeof createTransaction>[0])
      setShowModal(false)
      showSuccess(editing ? 'Transação atualizada!' : 'Transação registrada!')
      loadTransactions()
    } catch (err: unknown) {
      const data = (err as { response?: { data?: { errors?: Record<string, string[]>; message?: string } } })?.response?.data
      if (data?.errors) setError(Object.values(data.errors).flat().join(' '))
      else setError(data?.message ?? 'Erro ao salvar.')
    } finally {
      setLoading(false)
    }
  }

  function handleSort(col: SortCol) {
    if (sortCol === col) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    else { setSortCol(col); setSortDir('asc') }
  }

  function SortIcon({ col }: { col: SortCol }) {
    if (sortCol !== col) return <ArrowUpDown size={13} style={{ opacity: 0.35, marginLeft: 4 }} />
    return sortDir === 'asc'
      ? <ArrowUp size={13} style={{ marginLeft: 4 }} />
      : <ArrowDown size={13} style={{ marginLeft: 4 }} />
  }

  const filteredCategories = categories.filter((c) => c.type === form.type)
  const isParceladoMode = form.use_card && form.type === 'expense'
  const activeFilterCount = [filterType, filterPeriod, filterCategory, filterAccountCard].filter(Boolean).length

  const [expandedMonths, setExpandedMonths] = useState<Set<string>>(new Set())
  const [showPast, setShowPast] = useState(false)
  const [showFuture, setShowFuture] = useState(false)

  function toggleMonth(ym: string) {
    setExpandedMonths((prev) => {
      const next = new Set(prev)
      next.has(ym) ? next.delete(ym) : next.add(ym)
      return next
    })
  }

  const groupedByMonth = transactions.reduce<Record<string, Transaction[]>>((acc, tx) => {
    const month = tx.invoice_month
    if (!acc[month]) acc[month] = []
    acc[month].push(tx)
    return acc
  }, {})
  const monthKeys = Object.keys(groupedByMonth).sort((a, b) => b.localeCompare(a))
  const currentMonth = new Date().toISOString().slice(0, 7)
  const futureKeys = monthKeys.filter((k) => k > currentMonth)
  const currentKeys = monthKeys.filter((k) => k === currentMonth)
  const pastKeys = monthKeys.filter((k) => k < currentMonth)

  function formatMonthHeader(ym: string) {
    const [y, m] = ym.split('-').map(Number)
    return new Date(y, m - 1, 1).toLocaleString('pt-BR', { month: 'long', year: 'numeric' })
  }

  function monthTotal(txs: Transaction[]) {
    const inc = txs.filter(t => t.type === 'income').reduce((s, t) => s + Number(t.amount), 0)
    const exp = txs.filter(t => t.type === 'expense').reduce((s, t) => s + Number(t.amount), 0)
    return { inc, exp }
  }

  const perInstall = form.payment_mode === 'parcelado' && Number(form.amount) > 0 && Number(form.installments) >= 2
    ? Number(form.amount) / Number(form.installments)
    : null

  function renderMonthGroup(ym: string) {
    const txs = groupedByMonth[ym]
    const { inc, exp } = monthTotal(txs)
    const open = expandedMonths.has(ym)
    return (
      <div key={ym} className="tx-group">
        <button className="tx-month-header" onClick={() => toggleMonth(ym)}>
          <span className="tx-month-left">
            {open ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
            <span className="tx-month-label">{formatMonthHeader(ym)}</span>
            <span className="tx-month-count">{txs.length} {txs.length === 1 ? 'transação' : 'transações'}</span>
          </span>
          <span className="tx-month-totals">
            {inc > 0 && <span className="amount-income">+ {formatCurrency(inc)}</span>}
            {exp > 0 && <span className="amount-expense">− {formatCurrency(exp)}</span>}
          </span>
        </button>
        {open && (
          <div className="table-wrapper">
            <table className="table">
              <thead>
                <tr>
                  <th className="sort-th" onClick={() => handleSort('date')}>Data <SortIcon col="date" /></th>
                  <th className="sort-th" onClick={() => handleSort('description')}>Descrição <SortIcon col="description" /></th>
                  <th className="sort-th" onClick={() => handleSort('category')}>Categoria <SortIcon col="category" /></th>
                  <th className="sort-th" onClick={() => handleSort('account')}>Conta / Cartão <SortIcon col="account" /></th>
                  <th className="sort-th" onClick={() => handleSort('amount')}>Valor <SortIcon col="amount" /></th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {txs.map((tx) => (
                  <tr key={tx.id}>
                    <td>{tx.transaction_date.slice(8, 10)}/{tx.transaction_date.slice(5, 7)}/{tx.transaction_date.slice(0, 4)}</td>
                    <td>
                      {tx.is_recurring && (
                        <span title="Lançamento recorrente">
                          <Repeat size={13} className="tx-recurring-icon" />
                        </span>
                      )}
                      {tx.description}
                    </td>
                    <td>
                      {tx.category && (
                        <span className="badge" style={{ background: tx.category.color }}>{tx.category.name}</span>
                      )}
                    </td>
                    <td>
                      {tx.credit_card ? (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          <CardChip name={tx.credit_card.bank?.name ?? tx.credit_card.name} size={22} />
                          {tx.credit_card.name}
                        </span>
                      ) : (
                        tx.account?.name ?? '—'
                      )}
                    </td>
                    <td className={tx.type === 'income' ? 'amount-income' : 'amount-expense'}>
                      {tx.type === 'expense' ? '− ' : '+ '}{formatCurrency(Number(tx.amount))}
                    </td>
                    <td className="row-actions">
                      <button className="btn btn-icon" onClick={() => openEdit(tx)}><Pencil size={15} /></button>
                      <button className="btn btn-icon danger" onClick={() => handleDelete(tx.id)}><Trash2 size={15} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="page">
      <div className="page-header">
        <h2>Transações</h2>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            className={`btn ${showFilters ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setShowFilters((v) => !v)}
            style={{ position: 'relative' }}
          >
            <SlidersHorizontal size={15} />
            Filtros
            {activeFilterCount > 0 && (
              <span className="filter-badge">{activeFilterCount}</span>
            )}
          </button>
          <button className="btn btn-secondary" onClick={handleExportCsv}>
            <Download size={15} /> Exportar CSV
          </button>
          <button className="btn btn-primary" onClick={openCreate}><Plus size={16} /> Nova transação</button>
        </div>
      </div>

      {showFilters && (
        <div className="filter-panel">
          <select className="form-input filter-input" value={filterType} onChange={(e) => setFilterType(e.target.value)}>
            <option value="">Todos os tipos</option>
            <option value="income">Receitas</option>
            <option value="expense">Despesas</option>
          </select>
          <input className="form-input filter-input" type="month" value={filterPeriod}
            onChange={(e) => setFilterPeriod(e.target.value)} />
          <select className="form-input filter-input" value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)}>
            <option value="">Todas as categorias</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select className="form-input filter-input" value={filterAccountCard} onChange={(e) => setFilterAccountCard(e.target.value)}>
            <option value="">Todas as contas/cartões</option>
            <optgroup label="Contas">
              {accounts.map((a) => <option key={`account-${a.id}`} value={`account:${a.id}`}>{a.name}</option>)}
            </optgroup>
            <optgroup label="Cartões">
              {cards.map((c) => <option key={`card-${c.id}`} value={`card:${c.id}`}>{c.name}</option>)}
            </optgroup>
          </select>
          {activeFilterCount > 0 && (
            <button className="btn btn-secondary" onClick={() => { setFilterType(''); setFilterPeriod(''); setFilterCategory(''); setFilterAccountCard('') }}>
              <X size={14} /> Limpar
            </button>
          )}
        </div>
      )}

      <div className="tx-groups">
        {/* ── Faturas Futuras ───────────────────────────── */}
        {futureKeys.length > 0 && (
          <div className="tx-group">
            <button className="tx-parent-header" onClick={() => setShowFuture((v) => !v)}>
              <span className="tx-month-left">
                {showFuture ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                <span className="tx-parent-label">Faturas Futuras</span>
                <span className="tx-month-count">{futureKeys.length} {futureKeys.length === 1 ? 'período' : 'períodos'}</span>
              </span>
            </button>
            {showFuture && (
              <div className="tx-children">
                {futureKeys.map((ym) => renderMonthGroup(ym))}
              </div>
            )}
          </div>
        )}

        {/* ── Mês atual ─────────────────────────────────── */}
        {currentKeys.map((ym) => renderMonthGroup(ym))}

        {/* ── Faturas Anteriores ────────────────────────── */}
        {pastKeys.length > 0 && (
          <div className="tx-group">
            <button className="tx-parent-header" onClick={() => setShowPast((v) => !v)}>
              <span className="tx-month-left">
                {showPast ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                <span className="tx-parent-label">Faturas Anteriores</span>
                <span className="tx-month-count">{pastKeys.length} {pastKeys.length === 1 ? 'período' : 'períodos'}</span>
              </span>
            </button>
            {showPast && (
              <div className="tx-children">
                {pastKeys.map((ym) => renderMonthGroup(ym))}
              </div>
            )}
          </div>
        )}

        {transactions.length === 0 && (
          <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '32px 0' }}>
            Nenhuma transação encontrada.
          </p>
        )}

        {!filterPeriod && page < lastPage && (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '12px 0' }}>
            <button className="btn btn-secondary" onClick={loadMore} disabled={loadingMore}>
              {loadingMore ? <Loader2 size={15} className="spin" /> : null}
              {loadingMore ? 'Carregando…' : 'Carregar mais transações'}
            </button>
          </div>
        )}
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{editing ? 'Editar transação' : 'Nova transação'}</h3>
              <button className="btn btn-icon" onClick={() => setShowModal(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleSubmit}>
              {error && <p className="form-error">{error}</p>}

              <label className="form-label">
                Tipo
                <select className="form-input" value={form.type}
                  onChange={(e) => setForm((f) => ({ ...f, type: e.target.value as 'income' | 'expense', category_id: '', payment_mode: 'avista' }))}>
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
                  onChange={(e) => setForm((f) => ({ ...f, use_card: e.target.checked, account_id: '', credit_card_id: '', payment_mode: 'avista' }))} />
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

              {isParceladoMode && !editing && (
                <div className="installment-group">
                  <span className="form-label" style={{ marginBottom: 4 }}>Forma de pagamento</span>
                  <div className="radio-group">
                    <label className="radio-label">
                      <input type="radio" name="payment_mode" value="avista"
                        checked={form.payment_mode === 'avista'}
                        onChange={() => setForm((f) => ({ ...f, payment_mode: 'avista' }))} />
                      À vista
                    </label>
                    <label className="radio-label">
                      <input type="radio" name="payment_mode" value="parcelado"
                        checked={form.payment_mode === 'parcelado'}
                        onChange={() => setForm((f) => ({ ...f, payment_mode: 'parcelado' }))} />
                      Parcelado
                    </label>
                  </div>
                </div>
              )}

              <label className="form-label">
                {form.payment_mode === 'parcelado' ? 'Valor total (R$)' : 'Valor (R$)'}
                <CurrencyInput className="form-input" value={Number(form.amount) || 0}
                  onChange={(v) => setForm((f) => ({ ...f, amount: v.toFixed(2) }))} required />
              </label>

              {form.payment_mode === 'parcelado' && isParceladoMode && !editing && (
                <label className="form-label">
                  Número de parcelas
                  <input className="form-input" type="number" min="2" max="48" value={form.installments}
                    onChange={(e) => setForm((f) => ({ ...f, installments: e.target.value }))} required />
                  {perInstall && (
                    <span className="installment-preview">
                      {form.installments}x de {formatCurrency(perInstall)}
                    </span>
                  )}
                </label>
              )}

              <label className="form-label">
                Descrição
                <input className="form-input" type="text" value={form.description}
                  onChange={(e) => handleDescriptionChange(e.target.value)} required />
                {suggestion && (
                  <button type="button" className="suggest-chip" onClick={applySuggestion}>
                    <Sparkles size={12} /> Categoria sugerida: <strong>{suggestion.name}</strong> — aplicar
                  </button>
                )}
              </label>

              <label className="form-label">
                Data da {form.payment_mode === 'parcelado' ? '1ª parcela' : 'transação'}
                <input className="form-input" type="date" value={form.transaction_date}
                  onChange={(e) => setForm((f) => ({ ...f, transaction_date: e.target.value }))} required />
              </label>

              {editing && (
                <div className="form-label">
                  <span>Comprovante</span>
                  {editing.has_receipt ? (
                    <div className="receipt-row">
                      <button
                        type="button"
                        className="receipt-link"
                        onClick={handleViewReceipt}
                        disabled={loadingReceipt}
                      >
                        <Paperclip size={14} /> {loadingReceipt ? 'Carregando…' : (editing.receipt_original_name ?? 'Ver comprovante')}
                      </button>
                      <button type="button" className="btn btn-icon danger" onClick={handleRemoveReceipt} title="Remover comprovante">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ) : (
                    <input
                      className="form-input"
                      type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      onChange={handleReceiptChange}
                      disabled={uploadingReceipt}
                    />
                  )}
                  {uploadingReceipt && <span className="receipt-hint">Enviando…</span>}
                </div>
              )}

              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancelar</button>
                <button type="submit" className="btn btn-primary" disabled={loading}>
                  {loading ? 'Salvando…' : form.payment_mode === 'parcelado' ? `Criar ${form.installments} parcelas` : 'Salvar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {receiptPreview && (
        <div className="modal-overlay" onClick={closeReceiptPreview}>
          <div className="modal modal-receipt" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{receiptPreview.name}</h3>
              <button className="btn btn-icon" onClick={closeReceiptPreview}><X size={18} /></button>
            </div>
            <div className="receipt-preview-body">
              {receiptPreview.mime === 'application/pdf' ? (
                <iframe src={receiptPreview.url} title={receiptPreview.name} className="receipt-preview-pdf" />
              ) : (
                <img src={receiptPreview.url} alt={receiptPreview.name} className="receipt-preview-image" />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
