import { useState, useEffect, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts'
import {
  TrendingUp, TrendingDown, Layers, PiggyBank, Scale, AlertCircle, CheckCircle2, ChevronDown,
  Eye, EyeOff, X, Plus, ArrowLeftRight, CreditCard as CreditCardIcon, ArrowUp, ArrowDown,
} from 'lucide-react'
import CardChip from '../components/CardChip'
import { useAuthContext } from '../contexts/AuthContext'
import { useConfirm } from '../contexts/ConfirmContext'
import { useSuccess } from '../contexts/SuccessContext'
import { getBalanceByAccount, getBalanceByAccountAsOf, getCardExpensesByMonth, getUpcomingInvoices, getIncomeVsExpenses } from '../api/reports'
import { getTransactions } from '../api/transactions'
import { getAccounts } from '../api/accounts'
import { getCreditCards } from '../api/creditCards'
import { payInvoice, unpayInvoice, getInvoicePayments } from '../api/invoicePayments'
import type { AccountBalance, AccountBalanceAsOf, Transaction, CardExpenseByMonth, UpcomingInvoice, Account, CreditCard, MonthSummary } from '../types'
import CurrencyInput from '../components/ui/CurrencyInput'

function formatCurrency(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

const currentMonth = new Date().toISOString().slice(0, 7)
const today = new Date().toISOString().slice(0, 10)

function prevMonthOf(ym: string) {
  const [y, m] = ym.split('-').map(Number)
  return new Date(y, m - 2, 1).toISOString().slice(0, 7)
}

// Data de fechamento de uma fatura (mes = "YYYY-MM" do ciclo, não o mês de hoje):
// o dia de fechamento do cartão dentro daquele próprio mês do ciclo.
function closingDateOf(mes: string, closingDay: number) {
  const [y, m] = mes.split('-').map(Number)
  return `${y}-${String(m).padStart(2, '0')}-${String(closingDay).padStart(2, '0')}`
}

const ACCOUNT_TYPE_LABELS: Record<Account['type'], string> = {
  checking: 'Conta corrente',
  savings: 'Poupança',
  cash: 'Dinheiro',
  investment: 'Investimento',
}

const MINIMIZED_CARDS_KEY = 'dashboard-minimized-cards'

function loadMinimizedCardIds(): Set<number> {
  try {
    const raw = localStorage.getItem(MINIMIZED_CARDS_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return new Set(Array.isArray(parsed) ? parsed : [])
  } catch {
    return new Set()
  }
}

const HIDE_BALANCE_KEY = 'dashboard-hide-balance'

function loadHideBalance(): boolean {
  return localStorage.getItem(HIDE_BALANCE_KEY) === 'true'
}

function greetingForHour(hour: number) {
  if (hour < 12) return 'Bom dia'
  if (hour < 18) return 'Boa tarde'
  return 'Boa noite'
}

function formatDayLabel(dateStr: string) {
  const [y, m, d] = dateStr.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  const now = new Date()
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  const sameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
  if (sameDay(date, now)) return 'Hoje'
  if (sameDay(date, yesterday)) return 'Ontem'
  return date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long' })
}

function nextMonthLabel() {
  const [y, m] = currentMonth.split('-').map(Number)
  const d = new Date(y, m, 1)
  return d.toLocaleString('pt-BR', { month: 'long', year: 'numeric' })
}

function monthLabel(ym: string) {
  const [y, m] = ym.split('-').map(Number)
  return new Date(y, m - 1, 1).toLocaleString('pt-BR', { month: 'long', year: 'numeric' })
}

function fmtMonthShort(ym: string) {
  const [y, m] = ym.split('-').map(Number)
  return new Date(y, m - 1, 1).toLocaleString('pt-BR', { month: 'short', year: '2-digit' })
}

function formatDate(dateStr: string) {
  const [, m, d] = dateStr.split('-')
  return `${d}/${m}`
}

function trendStartMonth() {
  const d = new Date()
  d.setDate(1)
  d.setMonth(d.getMonth() - 5)
  return d.toISOString().slice(0, 10)
}

const AXIS_COLOR = 'var(--text-muted)'
const GRID_COLOR = 'var(--border)'
const INCOME_COLOR = 'var(--income)'
const EXPENSE_COLOR = 'var(--expense)'

interface PayModal {
  inv: UpcomingInvoice
}

function TrendTooltip({ active, payload, label }: { active?: boolean; payload?: { value: number; name: string; color: string }[]; label?: string }) {
  if (!active || !payload?.length) return null
  return (
    <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, padding: '10px 14px', fontSize: 13 }}>
      <p style={{ color: 'var(--text)', marginBottom: 6 }}>{label ? fmtMonthShort(label) : ''}</p>
      {payload.map((p) => (
        <p key={p.name} style={{ color: p.color, margin: '2px 0' }}>
          {p.name}: {formatCurrency(p.value)}
        </p>
      ))}
    </div>
  )
}

export default function Dashboard() {
  const navigate = useNavigate()
  const { user } = useAuthContext()
  const confirmAction = useConfirm()
  const showSuccess = useSuccess()

  const [selectedMonth, setSelectedMonth] = useState(currentMonth)
  const [selectedAccountId, setSelectedAccountId] = useState('all')

  const [balances, setBalances] = useState<AccountBalance[]>([])
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [cardRows, setCardRows] = useState<CardExpenseByMonth[]>([])
  const [upcoming, setUpcoming] = useState<UpcomingInvoice[]>([])
  const [trend, setTrend] = useState<MonthSummary[]>([])
  const [prevBalances, setPrevBalances] = useState<AccountBalanceAsOf[]>([])
  const [creditCards, setCreditCards] = useState<CreditCard[]>([])

  const [accounts, setAccounts] = useState<Account[]>([])
  const [paidInvoices, setPaidInvoices] = useState<{ credit_card_id: number; account_id: number; invoice_month: string; paid_at: string }[]>([])
  const [payModal, setPayModal] = useState<PayModal | null>(null)
  const [payForm, setPayForm] = useState({ account_id: '', amount: '', paid_at: today })
  const [payLoading, setPayLoading] = useState(false)
  const [payError, setPayError] = useState('')

  const [minimizedCardIds, setMinimizedCardIds] = useState<Set<number>>(loadMinimizedCardIds)
  const [showMinimized, setShowMinimized] = useState(false)
  const [hideBalance, setHideBalance] = useState(loadHideBalance)

  function toggleMinimizeCard(cardId: number) {
    setMinimizedCardIds((prev) => {
      const next = new Set(prev)
      if (next.has(cardId)) next.delete(cardId)
      else next.add(cardId)
      localStorage.setItem(MINIMIZED_CARDS_KEY, JSON.stringify([...next]))
      return next
    })
  }

  function toggleHideBalance() {
    setHideBalance((prev) => {
      localStorage.setItem(HIDE_BALANCE_KEY, String(!prev))
      return !prev
    })
  }

  function maskAmount(v: number) {
    return hideBalance ? '••••••' : formatCurrency(v)
  }

  async function loadAll() {
    const [bal, txs, cards, inv, paid, trendRes, prevBal] = await Promise.all([
      getBalanceByAccount(),
      getTransactions({ period: selectedMonth }),
      getCardExpensesByMonth(),
      getUpcomingInvoices(),
      getInvoicePayments(),
      getIncomeVsExpenses(trendStartMonth(), today),
      getBalanceByAccountAsOf(prevMonthOf(selectedMonth)),
    ])
    setBalances(bal.data.data)
    setTransactions(txs.data.data)
    setCardRows(cards.data.data)
    setUpcoming(inv.data.data)
    setPaidInvoices(paid.data.data)
    setTrend(trendRes.data.data)
    setPrevBalances(prevBal.data.data)
  }

  useEffect(() => {
    getAccounts().then((a) => setAccounts(a.data.data))
    getCreditCards().then((r) => setCreditCards(r.data.data))
  }, [])

  useEffect(() => {
    loadAll()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedMonth])

  function openPayModal(inv: UpcomingInvoice) {
    const defaultAccount = selectedAccountId !== 'all' ? selectedAccountId : (accounts[0]?.id.toString() ?? '')
    setPayModal({ inv })
    setPayForm({
      account_id: defaultAccount,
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
        invoice_month: payModal.inv.invoice_month,
        amount: Number(payForm.amount),
        paid_at: payForm.paid_at,
      })
      setPayModal(null)
      showSuccess('Fatura paga!')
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
    if (!(await confirmAction('Desfazer pagamento desta fatura?'))) return
    await unpayInvoice(inv.payment_id)
    loadAll()
  }

  const selectedAccount = selectedAccountId === 'all' ? null : accounts.find((a) => a.id.toString() === selectedAccountId)
  const filteredBalances = selectedAccountId === 'all' ? balances : balances.filter((b) => b.id.toString() === selectedAccountId)
  const filteredTransactions = selectedAccountId === 'all'
    ? transactions
    : transactions.filter((t) => t.account_id?.toString() === selectedAccountId)

  const totalBalance = balances.reduce((sum, b) => sum + Number(b.current_balance), 0)
  const filteredBalanceSum = filteredBalances.reduce((sum, b) => sum + Number(b.current_balance), 0)

  const income = transactions.filter((t) => t.type === 'income').reduce((s, t) => s + Number(t.amount), 0)
  const expenseAccount = transactions.filter((t) => t.type === 'expense' && t.account != null).reduce((s, t) => s + Number(t.amount), 0)
  // Usa o mês da fatura (ciclo de fechamento), não a data real da compra — assim bate com
  // o valor exato que aparece na fatura do banco, ao custo de uma compra do fim do mês
  // anterior poder entrar na fatura que fecha neste mês.
  const expenseCard = cardRows.filter((r) => r.mes === selectedMonth).reduce((s, r) => s + Number(r.total), 0)
  const totalExpense = expenseAccount + expenseCard
  // Faturas em aberto = faturas que já fecharam (usando o dia de fechamento de cada
  // cartão, não o rótulo do mês) e ainda não foram pagas. Comparar só pelo rótulo do mês
  // quebra em cartões cujo vencimento cai antes do fechamento no calendário (ex.: fecha
  // dia 26, vence dia 10) — a fatura do mês corrente ainda pode nem ter fechado.
  const cardClosingDay = new Map<number, number>()
  creditCards.forEach((c) => cardClosingDay.set(c.id, c.closing_day))
  const unpaidCardRows = cardRows
    .filter((r) => {
      const closingDay = cardClosingDay.get(r.id)
      const hasClosed = closingDay != null ? closingDateOf(r.mes, closingDay) <= today : r.mes <= currentMonth
      return hasClosed && !paidInvoices.some((p) => p.credit_card_id === r.id && p.invoice_month === r.mes)
    })
  const unpaidExpenseCard = unpaidCardRows.reduce((s, r) => s + Number(r.total), 0)
  const projectedBalance = totalBalance - unpaidExpenseCard

  // Cada fatura em aberto é atribuída à conta usada da última vez que aquele cartão foi pago,
  // já que o cartão em si não tem uma conta de pagamento fixa.
  const lastPaymentAccountByCard = new Map<number, number>()
  const paidInvoicesByDate = [...paidInvoices].sort((a, b) => a.paid_at.localeCompare(b.paid_at))
  paidInvoicesByDate.forEach((p) => {
    lastPaymentAccountByCard.set(p.credit_card_id, p.account_id)
  })
  const unpaidByAccount = new Map<number, number>()
  let unallocatedUnpaid = 0
  unpaidCardRows.forEach((r) => {
    const accId = lastPaymentAccountByCard.get(r.id)
    if (accId != null) {
      unpaidByAccount.set(accId, (unpaidByAccount.get(accId) ?? 0) + Number(r.total))
    } else {
      unallocatedUnpaid += Number(r.total)
    }
  })
  const projectedByAccount = balances.map((b) => ({
    id: b.id,
    name: b.name,
    projected: Number(b.current_balance) - (unpaidByAccount.get(b.id) ?? 0),
  }))
  // Quanto ficou em cada conta no fim do mês anterior ao filtro selecionado — saldo
  // acumulado até aquela data (initial_balance + transações + transferências − faturas
  // pagas), vindo pronto do backend (mesma fórmula de balanceByAccount, com corte de data).
  const previousMonth = prevMonthOf(selectedMonth)
  const prevBalanceByAccount = new Map<number, number>()
  prevBalances.forEach((b) => prevBalanceByAccount.set(b.id, Number(b.balance_as_of)))
  const totalPrevBalance = balances.reduce((s, b) => s + (prevBalanceByAccount.get(b.id) ?? 0), 0)

  const accountMeta = new Map<number, Account>()
  accounts.forEach((a) => accountMeta.set(a.id, a))

  // Dívida total = faturas do mês atual em diante que ainda não foram pagas; uma fatura
  // paga não é mais dívida, mesmo que o mês dela ainda não tenha virado.
  const debtCardRows = cardRows.filter((r) => r.mes >= currentMonth
    && !paidInvoices.some((p) => p.credit_card_id === r.id && p.invoice_month === r.mes))
  const totalCardDebt = debtCardRows.reduce((s, r) => s + Number(r.total), 0)
  const futureInvoicesCount = debtCardRows.filter((r) => r.mes > currentMonth).length
  const savingsRate = income > 0 ? ((income - totalExpense) / income) * 100 : null
  // Status de saúde financeira (Saudável/Atenção/Déficit), não é receita/despesa em si —
  // usa os tokens de status (success/invoice/danger), não income/expense.
  const savingsColor = savingsRate === null ? 'var(--text-muted)' : savingsRate >= 20 ? 'var(--success)' : savingsRate >= 0 ? 'var(--invoice)' : 'var(--danger)'

  // Faturas vencidas e já pagas somem da lista após o vencimento; em aberto continuam
  // visíveis até serem pagas (a API mantém vencidas não pagas além da janela de 15 dias).
  const visibleUpcoming = upcoming.filter((inv) => !(inv.days_until_due < 0 && inv.paid))
  const unpaidUpcoming = visibleUpcoming.filter((inv) => !inv.paid)
  const shownUpcoming = visibleUpcoming.filter((inv) => !minimizedCardIds.has(inv.id))
  const minimizedUpcoming = visibleUpcoming.filter((inv) => minimizedCardIds.has(inv.id))
  const trendData = trend.map((r) => ({ mes: r.mes, receitas: Number(r.receitas), despesas: Number(r.despesas) }))

  const heroValue = selectedAccountId === 'all' ? projectedBalance : filteredBalanceSum
  const heroLabel = selectedAccountId === 'all' ? 'Saldo disponível agora' : `Saldo disponível — ${selectedAccount?.name ?? ''}`

  const firstName = user?.name?.split(' ')[0] ?? ''
  const greeting = greetingForHour(new Date().getHours())
  const todayLabel = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })

  // Limite usado = tudo que ainda não foi pago (fatura atual + parcelas futuras já
  // comprometidas), igual à lógica de dívida total nos cartões — não só o mês atual,
  // e descontando faturas já pagas (que liberam limite de volta).
  const cardUsage = creditCards.map((c) => {
    const used = cardRows
      .filter((r) => r.id === c.id && r.mes >= currentMonth
        && !paidInvoices.some((p) => p.credit_card_id === r.id && p.invoice_month === r.mes))
      .reduce((s, r) => s + Number(r.total), 0)
    const limit = Number(c.limit)
    const pct = limit > 0 ? Math.min(100, (used / limit) * 100) : 0
    return { id: c.id, name: c.name, used, limit, pct }
  })

  // Agrupa as últimas transações por dia (extrato), assumindo que já vêm
  // ordenadas por data (a API já ordena por transaction_date desc).
  const recentTransactions = filteredTransactions.slice(0, 8)
  const dayGroups: { date: string; items: Transaction[]; net: number }[] = []
  recentTransactions.forEach((tx) => {
    const delta = tx.type === 'income' ? Number(tx.amount) : -Number(tx.amount)
    const last = dayGroups[dayGroups.length - 1]
    if (last && last.date === tx.transaction_date) {
      last.items.push(tx)
      last.net += delta
    } else {
      dayGroups.push({ date: tx.transaction_date, items: [tx], net: delta })
    }
  })

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h2>{greeting}, {firstName}</h2>
          <p className="page-subtitle">{todayLabel}</p>
        </div>
        <div className="date-range">
          <select className="form-input filter-input" value={selectedAccountId}
            onChange={(e) => setSelectedAccountId(e.target.value)}>
            <option value="all">Todas as contas</option>
            {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
          <input className="form-input filter-input" type="month" value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)} />
        </div>
      </div>

      <div className="quick-actions">
        <button className="quick-action-btn" onClick={() => navigate('/transactions')}>
          <Plus size={16} /> Nova transação
        </button>
        {unpaidUpcoming.length > 0 && (
          <button className="quick-action-btn" onClick={() => openPayModal(unpaidUpcoming[0])}>
            <CreditCardIcon size={16} /> Pagar fatura
          </button>
        )}
        <button className="quick-action-btn" onClick={() => navigate('/accounts')}>
          <ArrowLeftRight size={16} /> Transferir
        </button>
      </div>

      <div className="hero-balance">
        <div className="hero-balance-label-row">
          <span className="hero-balance-label">{heroLabel}</span>
          <button className="btn-icon" title={hideBalance ? 'Mostrar saldo' : 'Ocultar saldo'} onClick={toggleHideBalance}>
            {hideBalance ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>
        <div className={`hero-balance-value ${heroValue < 0 ? 'hero-balance-value--negative' : ''}`}>
          {maskAmount(heroValue)}
        </div>
        {selectedAccountId === 'all' && (
          <div className="hero-balance-sub">
            <span>Saldo bruto (soma das contas, sem descontar faturas): {maskAmount(totalBalance)}</span>
            <span>
              Faturas em aberto:{' '}
              <span style={{ color: unpaidExpenseCard > 0 ? 'var(--invoice)' : 'var(--success)', fontWeight: 500 }}>
                {unpaidExpenseCard > 0 ? '− ' : ''}{maskAmount(unpaidExpenseCard)}
              </span>
            </span>
          </div>
        )}
      </div>

      <div className="kpi-grid">
        <div className="kpi-card income">
          <div className="kpi-card-header">
            <TrendingUp size={17} className="kpi-icon" />
            <div className="kpi-label">Receitas em {monthLabel(selectedMonth)}</div>
          </div>
          <div className="kpi-value">{formatCurrency(income)}</div>
        </div>
        <div className="kpi-card expense">
          <div className="kpi-card-header">
            <TrendingDown size={17} className="kpi-icon" />
            <div className="kpi-label">Despesas em {monthLabel(selectedMonth)}</div>
          </div>
          <div className="kpi-value">{formatCurrency(totalExpense)}</div>
          <div className="kpi-sub">Conta: {formatCurrency(expenseAccount)} · Cartão: {formatCurrency(expenseCard)}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-card-header">
            <Scale size={17} className="kpi-icon" />
            <div className="kpi-label">Resultado do mês</div>
          </div>
          <div className={`kpi-value ${income - totalExpense >= 0 ? 'amount-income' : 'amount-expense'}`}>
            {formatCurrency(income - totalExpense)}
          </div>
        </div>
        <div className="kpi-card kpi-card--savings">
          <div className="kpi-card-header">
            <PiggyBank size={17} className="kpi-icon" />
            <div className="kpi-label">Taxa de economia</div>
          </div>
          <div className="kpi-value" style={{ color: savingsColor }}>
            {savingsRate === null ? '—' : `${savingsRate.toFixed(1)}%`}
          </div>
          <div className="kpi-sub">
            {savingsRate === null ? 'Sem receitas' : savingsRate >= 20 ? 'Saudável' : savingsRate >= 0 ? 'Atenção' : 'Déficit'}
          </div>
        </div>
      </div>

      <div className="section">
        <h3 className="section-title">Evolução (últimos 6 meses)</h3>
        {trendData.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', padding: '16px 0' }}>Sem dados suficientes ainda.</p>
        ) : (
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={trendData} margin={{ top: 4, right: 16, left: 0, bottom: 4 }}>
              <CartesianGrid stroke={GRID_COLOR} strokeDasharray="3 3" />
              <XAxis dataKey="mes" tickFormatter={fmtMonthShort} tick={{ fill: AXIS_COLOR, fontSize: 12 }} />
              <YAxis tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`} tick={{ fill: AXIS_COLOR, fontSize: 12 }} width={52} />
              <Tooltip content={<TrendTooltip />} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line type="monotone" dataKey="receitas" name="Receitas" stroke={INCOME_COLOR} strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 5 }} />
              <Line type="monotone" dataKey="despesas" name="Despesas" stroke={EXPENSE_COLOR} strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 5 }} />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      <div className="two-col">
        <div className="section">
          <h3 className="section-title">Saldo por conta</h3>
          <div className="balance-list">
            {balances.map((b, i) => {
              const prevBalance = prevBalanceByAccount.get(b.id) ?? 0
              const delta = Number(b.current_balance) - prevBalance
              const meta = accountMeta.get(b.id)
              return (
                <div key={i} className={`balance-item ${selectedAccountId !== 'all' && b.id.toString() === selectedAccountId ? 'balance-item--active' : ''}`}>
                  <div className="balance-info">
                    <div className="balance-name-row">
                      <CardChip name={meta?.bank.name ?? b.name} size={20} />
                      <span className="balance-name">{b.name}</span>
                    </div>
                    <span className="balance-sub">
                      {meta && ACCOUNT_TYPE_LABELS[meta.type]}
                      {meta && ' · '}
                      <span className={delta >= 0 ? 'amount-income' : 'amount-expense'} style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                        {delta >= 0 ? <ArrowUp size={11} /> : <ArrowDown size={11} />}
                        {maskAmount(Math.abs(delta))} vs {fmtMonthShort(previousMonth)}
                      </span>
                    </span>
                  </div>
                  <span className={Number(b.current_balance) >= 0 ? 'amount-income' : 'amount-expense'}>
                    {maskAmount(Number(b.current_balance))}
                  </span>
                </div>
              )
            })}
          </div>

          {balances.length > 0 && (
            <div className="projection-box">
              <div className="projection-row projection-total">
                <span>Total que ficou em {monthLabel(previousMonth)}</span>
                <span className={totalPrevBalance >= 0 ? 'amount-income' : 'amount-expense'}>
                  {maskAmount(totalPrevBalance)}
                </span>
              </div>
            </div>
          )}

          {unpaidExpenseCard > 0 && (
            <div className="projection-box">
              <div className="projection-title">Saldo projetado por conta — após faturas ({nextMonthLabel()})</div>
              {projectedByAccount.map((b) => (
                <div className="projection-row" key={b.id}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <CardChip name={accountMeta.get(b.id)?.bank.name ?? b.name} size={18} />
                    {b.name}
                  </span>
                  <span className={b.projected >= 0 ? 'amount-income' : 'amount-expense'}>
                    {maskAmount(b.projected)}
                  </span>
                </div>
              ))}
              {unallocatedUnpaid > 0 && (
                <div className="projection-row">
                  <span>Faturas sem conta de pagamento definida</span>
                  <span className="amount-expense">− {maskAmount(unallocatedUnpaid)}</span>
                </div>
              )}
              <div className="projection-row projection-total">
                <span>Total projetado</span>
                <span className={projectedBalance >= 0 ? 'amount-income' : 'amount-expense'}>
                  {maskAmount(projectedBalance)}
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="section">
          {totalCardDebt > 0 && (
            <div className="debt-strip">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Layers size={15} />
                Dívida total nos cartões
                {futureInvoicesCount > 0 && (
                  <span className="kpi-sub" style={{ marginTop: 0 }}>({futureInvoicesCount} fatura(s) futura(s))</span>
                )}
              </span>
              <span className="amount-expense" style={{ fontWeight: 700 }}>{formatCurrency(totalCardDebt)}</span>
            </div>
          )}

          {cardUsage.length > 0 && (
            <div className="card-usage-list">
              {cardUsage.map((c) => (
                <div className="card-usage-item" key={c.id}>
                  <div className="card-usage-header">
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                      <CardChip name={c.name} size={20} />
                      {c.name}
                    </span>
                    <span className="kpi-sub" style={{ marginTop: 0 }}>
                      {formatCurrency(c.used)} de {formatCurrency(c.limit)}
                    </span>
                  </div>
                  <div className="goal-progress-wrap">
                    <div className="goal-progress-bar">
                      <div className="goal-progress-fill"
                        style={{ width: `${c.pct}%`, background: c.pct >= 90 ? 'var(--expense)' : c.pct >= 70 ? 'var(--invoice)' : 'var(--success)' }} />
                    </div>
                    <span className="goal-pct">{c.pct.toFixed(0)}%</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {visibleUpcoming.length > 0 && (
            <>
              <h3 className="section-title" style={{ marginTop: totalCardDebt > 0 ? '4px' : undefined }}>Próximos vencimentos</h3>
              {shownUpcoming.length > 0 && (
                <div className="upcoming-list">
                  {shownUpcoming.map((inv) => (
                    <div key={`${inv.id}-${inv.invoice_month}`}
                      className={`upcoming-item ${!inv.paid && inv.days_until_due <= 2 ? 'upcoming-urgent' : ''} ${inv.paid ? 'upcoming-paid' : ''}`}>
                      <div className="upcoming-left">
                        {inv.paid
                          ? <CheckCircle2 size={15} className="upcoming-icon-paid" />
                          : <AlertCircle size={15} className="upcoming-icon" />}
                        <CardChip name={inv.name} size={24} />
                        <div>
                          <div className="upcoming-name">{inv.name}</div>
                          <div className="upcoming-date">
                            {inv.paid ? 'Paga — ' : ''}Vence {formatDate(inv.due_date)}
                            {!inv.paid && (inv.days_until_due < 0
                              ? ` — venceu há ${Math.abs(inv.days_until_due)} dia${inv.days_until_due === -1 ? '' : 's'}`
                              : inv.days_until_due === 0 ? ' — hoje' : inv.days_until_due === 1 ? ' — amanhã' : ` — em ${inv.days_until_due} dias`)}
                          </div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ color: inv.paid ? 'var(--success)' : 'var(--invoice)', fontWeight: 500 }}>
                          {formatCurrency(inv.invoice_total)}
                        </span>
                        {inv.paid ? (
                          <button className="btn btn-icon" title="Desfazer pagamento"
                            onClick={() => handleUnpay(inv)} style={{ color: 'var(--success)' }}>
                            <X size={14} />
                          </button>
                        ) : (
                          <button className="btn btn-primary" style={{ fontSize: 12, padding: '4px 10px' }}
                            onClick={() => openPayModal(inv)}>
                            Pagar
                          </button>
                        )}
                        <button className="btn btn-icon" title="Minimizar este cartão"
                          onClick={() => toggleMinimizeCard(inv.id)}>
                          <EyeOff size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {unpaidUpcoming.length === 0 && visibleUpcoming.length > 0 && (
                <p style={{ fontSize: 12, color: 'var(--success)', marginTop: 4 }}>Todas as faturas do período estão pagas.</p>
              )}
              {minimizedUpcoming.length > 0 && (
                <div className="minimized-dropdown">
                  <button className="minimized-toggle" onClick={() => setShowMinimized((v) => !v)}>
                    <ChevronDown size={14} className={`minimized-chevron ${showMinimized ? 'minimized-chevron--open' : ''}`} />
                    {minimizedUpcoming.length} {minimizedUpcoming.length > 1 ? 'cartões minimizados' : 'cartão minimizado'}
                  </button>
                  {showMinimized && (
                    <div className="minimized-list">
                      {minimizedUpcoming.map((inv) => (
                        <div key={`${inv.id}-${inv.invoice_month}`} className="minimized-item">
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                            <CardChip name={inv.name} size={20} />
                            {inv.name}
                          </span>
                          <button className="btn btn-icon" title="Maximizar este cartão"
                            onClick={() => toggleMinimizeCard(inv.id)}>
                            <Eye size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}

          <h3 className="section-title" style={{ marginTop: (visibleUpcoming.length > 0 || totalCardDebt > 0) ? '20px' : undefined }}>
            Últimas transações {selectedAccountId !== 'all' ? `— ${selectedAccount?.name ?? ''}` : ''} em {monthLabel(selectedMonth)}
          </h3>
          <div className="recent-list">
            {filteredTransactions.length === 0 && (
              <p style={{ color: 'var(--text-muted)', padding: '8px 0', fontSize: 13 }}>Nenhuma transação neste período.</p>
            )}
            {dayGroups.map((group) => (
              <div key={group.date} className="recent-day-group">
                <div className="recent-day-header">
                  <span>{formatDayLabel(group.date)}</span>
                  <span className={group.net >= 0 ? 'amount-income' : 'amount-expense'}>
                    {group.net >= 0 ? '+ ' : '- '}{formatCurrency(Math.abs(group.net))}
                  </span>
                </div>
                {group.items.map((tx) => (
                  <div key={tx.id} className="recent-item">
                    <div className="recent-desc">
                      <span className="tx-dot" style={{ background: tx.category.color }} />
                      {tx.description}
                    </div>
                    <div className={tx.type === 'income' ? 'amount-income' : 'amount-expense'}>
                      {tx.type === 'expense' ? '- ' : '+ '}
                      {formatCurrency(Number(tx.amount))}
                    </div>
                  </div>
                ))}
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
                <CurrencyInput className="form-input" value={Number(payForm.amount) || 0}
                  onChange={(v) => setPayForm((f) => ({ ...f, amount: v.toFixed(2) }))} required />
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
                Data do pagamento
                <input className="form-input" type="date" value={payForm.paid_at}
                  onChange={(e) => setPayForm((f) => ({ ...f, paid_at: e.target.value }))} required />
              </label>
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
