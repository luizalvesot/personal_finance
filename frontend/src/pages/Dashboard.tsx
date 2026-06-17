import { useState, useEffect } from 'react'
import { TrendingUp, TrendingDown, Landmark, CreditCard, Wallet, Layers, PiggyBank, AlertCircle } from 'lucide-react'
import { getBalanceByAccount, getCardExpensesByMonth, getUpcomingInvoices } from '../api/reports'
import { getTransactions } from '../api/transactions'
import type { AccountBalance, Transaction, CardExpenseByMonth, UpcomingInvoice } from '../types'

function formatCurrency(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

const currentMonth = new Date().toISOString().slice(0, 7)

function nextMonthLabel() {
  const [y, m] = currentMonth.split('-').map(Number)
  const d = new Date(y, m, 1)
  return d.toLocaleString('pt-BR', { month: 'long', year: 'numeric' })
}

function formatDate(dateStr: string) {
  const [, m, d] = dateStr.split('-')
  return `${d}/${m}`
}

export default function Dashboard() {
  const [balances, setBalances] = useState<AccountBalance[]>([])
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [cardRows, setCardRows] = useState<CardExpenseByMonth[]>([])
  const [upcoming, setUpcoming] = useState<UpcomingInvoice[]>([])

  useEffect(() => {
    getBalanceByAccount().then((r) => setBalances(r.data.data))
    getTransactions({ period: currentMonth }).then((r) => setTransactions(r.data.data))
    getCardExpensesByMonth().then((r) => setCardRows(r.data.data))
    getUpcomingInvoices().then((r) => setUpcoming(r.data.data))
  }, [])

  const totalBalance = balances.reduce((sum, b) => sum + Number(b.current_balance), 0)

  const income = transactions
    .filter((t) => t.type === 'income')
    .reduce((s, t) => s + Number(t.amount), 0)

  const expenseAccount = transactions
    .filter((t) => t.type === 'expense' && t.account != null)
    .reduce((s, t) => s + Number(t.amount), 0)

  const expenseCard = cardRows
    .filter((r) => r.mes === currentMonth)
    .reduce((s, r) => s + Number(r.total), 0)

  const totalExpense = expenseAccount + expenseCard
  const projectedBalance = totalBalance - expenseCard

  const totalCardDebt = cardRows
    .filter((r) => r.mes >= currentMonth)
    .reduce((s, r) => s + Number(r.total), 0)

  const savingsRate = income > 0 ? ((income - totalExpense) / income) * 100 : null
  const savingsClass = savingsRate === null ? '' : savingsRate >= 20 ? 'amount-income' : savingsRate >= 0 ? 'amount-warning' : 'amount-expense'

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
              {cardRows.filter((r) => r.mes > currentMonth).length} fatura{cardRows.filter((r) => r.mes > currentMonth).length > 1 ? 's' : ''} futura{cardRows.filter((r) => r.mes > currentMonth).length > 1 ? 's' : ''}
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
                  <div key={inv.id} className={`upcoming-item ${inv.days_until_due <= 2 ? 'upcoming-urgent' : ''}`}>
                    <div className="upcoming-left">
                      <AlertCircle size={15} className="upcoming-icon" />
                      <div>
                        <div className="upcoming-name">{inv.name}</div>
                        <div className="upcoming-date">
                          Vence {formatDate(inv.due_date)}
                          {inv.days_until_due === 0 ? ' — hoje' : inv.days_until_due === 1 ? ' — amanhã' : ` — em ${inv.days_until_due} dias`}
                        </div>
                      </div>
                    </div>
                    <span className="amount-expense">{formatCurrency(inv.invoice_total)}</span>
                  </div>
                ))}
              </div>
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
    </div>
  )
}
