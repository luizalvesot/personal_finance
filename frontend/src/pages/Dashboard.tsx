import { useState, useEffect, type FormEvent } from 'react'
import { TrendingUp, TrendingDown, Landmark, CreditCard, Wallet, Layers, PiggyBank, AlertCircle, CheckCircle2, X } from 'lucide-react'
import { getBalanceByAccount, getCardExpensesByMonth, getUpcomingInvoices } from '../api/reports'
import { getTransactions } from '../api/transactions'
import { getAccounts } from '../api/accounts'
import { getCategories } from '../api/categories'
import { payInvoice, unpayInvoice } from '../api/invoicePayments'
import type { AccountBalance, Transaction, CardExpenseByMonth, UpcomingInvoice, Account, Category } from '../types'

function formatCurrency(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

const currentMonth = new Date().toISOString().slice(0, 7)
const today = new Date().toISOString().slice(0, 10)

function nextMonthLabel() {
  const [y, m] = currentMonth.split('-').map(Number)
  const d = new Date(y, m, 1)
  return d.toLocaleString('pt-BR', { month: 'long', year: 'numeric' })
}

function formatDate(dateStr: string) {
  const [, m, d] = dateStr.split('-')
  return `${d}/${m}`
}

interface PayModal {
  inv: UpcomingInvoice
}

export default function Dashboard() {
  const [balances, setBalances] = useState<AccountBalance[]>([])
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [cardRows, setCardRows] = useState<CardExpenseByMonth[]>([])
  const [upcoming, setUpcoming] = useState<UpcomingInvoice[]>([])

  const [accounts, setAccounts] = useState<Account[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [payModal, setPayModal] = useState<PayModal | null>(null)
  const [payForm, setPayForm] = useState({ account_id: '', category_id: '', amount: '', paid_at: today })
  const [payLoading, setPayLoading] = useState(false)
  const [payError, setPayError] = useState('')

  async function loadAll() {
    const [bal, txs, cards, inv] = await Promise.all([
      getBalanceByAccount(),
      getTransactions({ period: currentMonth }),
      getCardExpensesByMonth(),
      getUpcomingInvoices(),
    ])
    setBalances(bal.data.data)
    setTransactions(txs.data.data)
    setCardRows(cards.data.data)
    setUpcoming(inv.data.data)
  }

  useEffect(() => {
    loadAll()
    Promise.all([getAccounts(), getCategories()]).then(([a, c]) => {
      setAccounts(a.data.data)
      setCategories(c.data.data.filter((cat: Category) => cat.type === 'expense'))
    })
  }, [])

  function openPayModal(inv: UpcomingInvoice) {
    setPayModal({ inv })
    setPayForm({
      account_id: accounts[0]?.id.toString() ?? '',
      category_id: categories[0]?.id.toString() ?? '',
      amount: inv.invoice_total.toFixed(2),
      paid_at: today,
    })
    setPayError('')
  }

  async function handlePay(e: FormEvent) {
    e.preventDefault()
    if (!payModal) return
    setPayLoading(true); setPayError('')
    try {
      await payInvoice({
        credit_card_id: payModal.inv.id,
        account_id: Number(payForm.account_id),
        category_id: Number(payForm.category_id),
        invoice_month: payModal.inv.invoice_month,
        amount: Number(payForm.amount),
        paid_at: payForm.paid_at,
      })
      setPayModal(null)
      loadAll()
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
      setPayError(msg ?? 'Erro ao registrar pagamento.')
    } finally {
      setPayLoading(false)
    }
  }

  async function handleUnpay(inv: UpcomingInvoice) {
    if (!inv.payment_id) return
    if (!confirm('Desfazer pagamento desta fatura? A transação correspondente também será removida.')) return
    await unpayInvoice(inv.payment_id)
    loadAll()
  }

  const totalBalance = balances.reduce((sum, b) => sum + Number(b.current_balance), 0)
  const income = transactions.filter((t) => t.type === 'income').reduce((s, t) => s + Number(t.amount), 0)
  const expenseAccount = transactions.filter((t) => t.type === 'expense' && t.account != null).reduce((s, t) => s + Number(t.amount), 0)
  const expenseCard = cardRows.filter((r) => r.mes === currentMonth).reduce((s, r) => s + Number(r.total), 0)
  const totalExpense = expenseAccount + expenseCard
  const projectedBalance = totalBalance - expenseCard
  const totalCardDebt = cardRows.filter((r) => r.mes >= currentMonth).reduce((s, r) => s + Number(r.total), 0)
  const savingsRate = income > 0 ? ((income - totalExpense) / income) * 100 : null
  const savingsClass = savingsRate === null ? '' : savingsRate >= 20 ? 'amount-income' : savingsRate >= 0 ? 'amount-warning' : 'amount-expense'

  const unpaidUpcoming = upcoming.filter((inv) => !inv.paid)

  return (
    <div className="page">
      <div className="kpi-grid">
        <div className="kpi-card">
          <Landmark size={24} className="kpi-icon" />
          <div className="kpi-label">Saldo total</div>
          <div className="kpi-value">{formatCurrency(totalBalance)}</div>
        </div>
        <div className="kpi-card income">
          <TrendingUp size={24} className="kpi-icon" />
          <div className="kpi-label">Receitas do mês</div>
          <div className="kpi-value">{formatCurrency(income)}</div>
        </div>
        <div className="kpi-card expense">
          <Wallet size={24} className="kpi-icon" />
          <div className="kpi-label">Despesas em conta</div>
          <div className="kpi-value">{formatCurrency(expenseAccount)}</div>
        </div>
        <div className="kpi-card expense">
          <CreditCard size={24} className="kpi-icon" />
          <div className="kpi-label">Despesas no cartão</div>
          <div className="kpi-value">{formatCurrency(expenseCard)}</div>
        </div>
        <div className="kpi-card expense">
          <TrendingDown size={24} className="kpi-icon" />
          <div className="kpi-label">Total de despesas</div>
          <div className="kpi-value">{formatCurrency(totalExpense)}</div>
        </div>
        <div className="kpi-card kpi-card--debt">
          <Layers size={24} className="kpi-icon" />
          <div className="kpi-label">Dívida total nos cartões</div>
          <div className="kpi-value">{formatCurrency(totalCardDebt)}</div>
          {cardRows.filter((r) => r.mes > currentMonth).length > 0 && (
            <div className="kpi-sub">
              {cardRows.filter((r) => r.mes > currentMonth).length} fatura(s) futura(s)
            </div>
          )}
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Saldo do mês</div>
          <div className={`kpi-value ${income - totalExpense >= 0 ? 'amount-income' : 'amount-expense'}`}>
            {formatCurrency(income - totalExpense)}
          </div>
        </div>
        <div className="kpi-card kpi-card--savings">
          <PiggyBank size={24} className="kpi-icon" />
          <div className="kpi-label">Taxa de economia</div>
          <div className={`kpi-value ${savingsClass}`}>
            {savingsRate === null ? '—' : `${savingsRate.toFixed(1)}%`}
          </div>
          <div className="kpi-sub">
            {savingsRate === null ? 'Sem receitas' : savingsRate >= 20 ? 'Saudável' : savingsRate >= 0 ? 'Atenção' : 'Déficit'}
          </div>
        </div>
      </div>

      <div className="two-col">
        <div className="section">
          <h3 className="section-title">Saldo por conta</h3>
          <div className="balance-list">
            {balances.map((b, i) => (
              <div key={i} className="balance-item">
                <span className="balance-name">{b.name}</span>
                <span className={Number(b.current_balance) >= 0 ? 'amount-income' : 'amount-expense'}>
                  {formatCurrency(Number(b.current_balance))}
                </span>
              </div>
            ))}
          </div>

          {expenseCard > 0 && (
            <div className="projection-box">
              <div className="projection-title">Projeção após faturas ({nextMonthLabel()})</div>
              <div className="projection-row">
                <span>Faturas pendentes</span>
                <span className="amount-expense">− {formatCurrency(expenseCard)}</span>
              </div>
              <div className="projection-row projection-total">
                <span>Saldo projetado</span>
                <span className={projectedBalance >= 0 ? 'amount-income' : 'amount-expense'}>
                  {formatCurrency(projectedBalance)}
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="section">
          {upcoming.length > 0 && (
            <>
              <h3 className="section-title">Próximos vencimentos</h3>
              <div className="upcoming-list">
                {upcoming.map((inv) => (
                  <div key={`${inv.id}-${inv.invoice_month}`}
                    className={`upcoming-item ${!inv.paid && inv.days_until_due <= 2 ? 'upcoming-urgent' : ''} ${inv.paid ? 'upcoming-paid' : ''}`}>
                    <div className="upcoming-left">
                      {inv.paid
                        ? <CheckCircle2 size={15} className="upcoming-icon-paid" />
                        : <AlertCircle size={15} className="upcoming-icon" />}
                      <div>
                        <div className="upcoming-name">{inv.name}</div>
                        <div className="upcoming-date">
                          {inv.paid ? 'Paga — ' : ''}Vence {formatDate(inv.due_date)}
                          {!inv.paid && (inv.days_until_due === 0 ? ' — hoje' : inv.days_until_due === 1 ? ' — amanhã' : ` — em ${inv.days_until_due} dias`)}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span className={inv.paid ? 'amount-income' : 'amount-expense'}>
                        {formatCurrency(inv.invoice_total)}
                      </span>
                      {inv.paid ? (
                        <button className="btn btn-icon" title="Desfazer pagamento"
                          onClick={() => handleUnpay(inv)} style={{ color: '#10b981' }}>
                          <X size={14} />
                        </button>
                      ) : (
                        <button className="btn btn-primary" style={{ fontSize: 12, padding: '4px 10px' }}
                          onClick={() => openPayModal(inv)}>
                          Pagar
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              {unpaidUpcoming.length === 0 && upcoming.length > 0 && (
                <p style={{ fontSize: 12, color: '#10b981', marginTop: 4 }}>Todas as faturas do período estão pagas.</p>
              )}
            </>
          )}

          <h3 className="section-title" style={{ marginTop: upcoming.length > 0 ? '20px' : undefined }}>Últimas transações</h3>
          <div className="recent-list">
            {transactions.slice(0, 8).map((tx) => (
              <div key={tx.id} className="recent-item">
                <div className="recent-desc">{tx.description}</div>
                <div className={tx.type === 'income' ? 'amount-income' : 'amount-expense'}>
                  {tx.type === 'expense' ? '- ' : '+ '}
                  {formatCurrency(Number(tx.amount))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Modal pagar fatura */}
      {payModal && (
        <div className="modal-overlay" onClick={() => setPayModal(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Pagar fatura — {payModal.inv.name}</h3>
              <button className="btn btn-icon" onClick={() => setPayModal(null)}><X size={18} /></button>
            </div>
            <form onSubmit={handlePay}>
              {payError && <p className="form-error">{payError}</p>}
              <label className="form-label">
                Valor (R$)
                <input className="form-input" type="number" step="0.01" min="0.01"
                  value={payForm.amount}
                  onChange={(e) => setPayForm((f) => ({ ...f, amount: e.target.value }))} required />
              </label>
              <label className="form-label">
                Conta debitada
                <select className="form-input" value={payForm.account_id}
                  onChange={(e) => setPayForm((f) => ({ ...f, account_id: e.target.value }))} required>
                  <option value="">Selecione…</option>
                  {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
              </label>
              <label className="form-label">
                Categoria
                <select className="form-input" value={payForm.category_id}
                  onChange={(e) => setPayForm((f) => ({ ...f, category_id: e.target.value }))} required>
                  <option value="">Selecione…</option>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </label>
              <label className="form-label">
                Data do pagamento
                <input className="form-input" type="date" value={payForm.paid_at}
                  onChange={(e) => setPayForm((f) => ({ ...f, paid_at: e.target.value }))} required />
              </label>
              <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                Uma transação de despesa será criada automaticamente na conta selecionada.
              </p>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setPayModal(null)}>Cancelar</button>
                <button type="submit" className="btn btn-primary" disabled={payLoading}>
                  {payLoading ? 'Registrando…' : 'Confirmar pagamento'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
