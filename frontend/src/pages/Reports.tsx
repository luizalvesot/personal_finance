import { useState, useEffect } from 'react'
import { Download } from 'lucide-react'
import {
  LineChart, Line, BarChart, Bar, Sankey,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts'
import {
  getExpensesByCategory, getIncomeByCategory, getIncomeVsExpenses, getCardExpensesByMonth,
  getPatrimonyEvolution, getCategoryComparison,
} from '../api/reports'
import { getInvoicePayments } from '../api/invoicePayments'
import type { ExpenseByCategory, MonthSummary, CardExpenseByMonth, PatrimonyPoint, CategoryComparison } from '../types'
import CardChip from '../components/CardChip'

function formatCurrency(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function fmtMonth(ym: string) {
  const [y, m] = ym.split('-').map(Number)
  return new Date(y, m - 1, 1).toLocaleString('pt-BR', { month: 'short', year: '2-digit' })
}

const thisYear  = new Date().getFullYear()
const thisMonth = new Date().toISOString().slice(0, 7)
const prevMonth = (() => {
  const d = new Date(); d.setMonth(d.getMonth() - 1); return d.toISOString().slice(0, 7)
})()
const defaultStart = `${thisYear}-01-01`
const defaultEnd   = `${thisYear}-12-31`

const AXIS_COLOR    = 'var(--text-muted)'
const GRID_COLOR    = 'var(--border)'
const LINE_COLOR    = 'var(--brand)'
const BAR1_COLOR    = 'var(--brand)'
const BAR2_COLOR    = 'var(--invoice)'
const TOOLTIP_STYLE = { background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8 }

interface SankeyNodePayload {
  name: string
  color: string
  side: 'left' | 'middle' | 'right'
}

function SankeyNode({ x, y, width, height, payload }: { x: number; y: number; width: number; height: number; payload: SankeyNodePayload }) {
  if (payload.side === 'middle') {
    return (
      <g>
        <rect x={x} y={y} width={width} height={height} fill={payload.color} rx={2} />
        <text x={x + width / 2} y={y - 8} textAnchor="middle" fontSize={12} fontWeight={600} fill="var(--text-muted)">
          {payload.name}
        </text>
      </g>
    )
  }
  const isLeft = payload.side === 'left'
  return (
    <g>
      <rect x={x} y={y} width={width} height={height} fill={payload.color} rx={2} />
      <text
        x={isLeft ? x - 8 : x + width + 8}
        y={y + height / 2}
        dy="0.35em"
        textAnchor={isLeft ? 'end' : 'start'}
        fontSize={12}
        fill="var(--text-muted)"
      >
        {payload.name}
      </text>
    </g>
  )
}

function CurrencyTooltip({ active, payload, label }: { active?: boolean; payload?: { value: number; name: string; color: string }[]; label?: string }) {
  if (!active || !payload?.length) return null
  return (
    <div style={{ ...TOOLTIP_STYLE, padding: '10px 14px', fontSize: 13 }}>
      <p style={{ color: 'var(--text)', marginBottom: 6 }}>{label}</p>
      {payload.map((p) => (
        <p key={p.name} style={{ color: p.color, margin: '2px 0' }}>
          {p.name}: {formatCurrency(p.value)}
        </p>
      ))}
    </div>
  )
}

export default function Reports() {
  const [startDate, setStartDate]   = useState(defaultStart)
  const [endDate, setEndDate]       = useState(defaultEnd)
  const [byCategory, setByCategory] = useState<ExpenseByCategory[]>([])
  const [incomeByCategory, setIncomeByCategory] = useState<ExpenseByCategory[]>([])
  const [monthSummary, setMonthSummary] = useState<MonthSummary[]>([])
  const [cardMonthly, setCardMonthly]   = useState<CardExpenseByMonth[]>([])
  const [patrimony, setPatrimony]       = useState<PatrimonyPoint[]>([])
  const [comparison, setComparison]     = useState<CategoryComparison[]>([])
  const [cmpMonth1, setCmpMonth1]       = useState(prevMonth)
  const [cmpMonth2, setCmpMonth2]       = useState(thisMonth)
  const [paidInvoices, setPaidInvoices] = useState<{ credit_card_id: number; invoice_month: string }[]>([])

  useEffect(() => {
    getPatrimonyEvolution().then((r) => setPatrimony(r.data.data))
    getInvoicePayments().then((r) => setPaidInvoices(r.data.data))
  }, [])

  useEffect(() => {
    getExpensesByCategory(startDate, endDate).then((r) => setByCategory(r.data.data))
    getIncomeByCategory(startDate, endDate).then((r) => setIncomeByCategory(r.data.data))
    getIncomeVsExpenses(startDate, endDate).then((r) => setMonthSummary(r.data.data))
    getCardExpensesByMonth().then((r) => setCardMonthly(r.data.data))
  }, [startDate, endDate])

  useEffect(() => {
    getCategoryComparison(cmpMonth1, cmpMonth2).then((r) => setComparison(r.data.data))
  }, [cmpMonth1, cmpMonth2])

  const totalExpenses = byCategory.reduce((s, c) => s + Number(c.total), 0)

  // Sankey: receitas por categoria → Total do período → despesas por categoria.
  const sankeyIncome = incomeByCategory.filter((c) => Number(c.total) > 0)
  const sankeyExpense = byCategory.filter((c) => Number(c.total) > 0)
  const sankeyData = {
    nodes: [
      ...sankeyIncome.map((c) => ({ name: c.name, color: c.color, side: 'left' as const })),
      { name: 'Total', color: 'var(--text-muted)', side: 'middle' as const },
      ...sankeyExpense.map((c) => ({ name: c.name, color: c.color, side: 'right' as const })),
    ],
    links: [
      ...sankeyIncome.map((c, i) => ({ source: i, target: sankeyIncome.length, value: Number(c.total) })),
      ...sankeyExpense.map((c, i) => ({ source: sankeyIncome.length, target: sankeyIncome.length + 1 + i, value: Number(c.total) })),
    ],
  }

  return (
    <div className="page">
      <div className="page-header">
        <h2>Relatórios</h2>
        <div className="date-range">
          <input className="form-input filter-input" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          <span>até</span>
          <input className="form-input filter-input" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          <button
            className="btn btn-secondary"
            onClick={() => {
              window.location.href = `/api/reports/export?start_date=${startDate}&end_date=${endDate}`
            }}
          >
            <Download size={15} /> Exportar PDF
          </button>
        </div>
      </div>

      <div className="reports-grid">

        {/* Linha 1 ── Receitas × Despesas por mês */}
        <div className="section">
          <h3 className="section-title">Receitas × Despesas por mês</h3>
          <div className="table-wrapper">
            <table className="table table--striped">
              <thead>
                <tr>
                  <th>Mês</th>
                  <th>Receitas</th>
                  <th>Despesas</th>
                  <th>Saldo</th>
                </tr>
              </thead>
              <tbody>
                {monthSummary.map((row) => (
                  <tr key={row.mes}>
                    <td>{row.mes}</td>
                    <td className="amount-income">{formatCurrency(Number(row.receitas))}</td>
                    <td className="amount-expense">{formatCurrency(Number(row.despesas))}</td>
                    <td className={Number(row.receitas) - Number(row.despesas) >= 0 ? 'amount-income' : 'amount-expense'}>
                      {formatCurrency(Number(row.receitas) - Number(row.despesas))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Linha 1 ── Gastos no cartão por mês */}
        <div className="section">
          <h3 className="section-title">Gastos no cartão por mês</h3>
          <div className="table-wrapper">
            <table className="table table--striped">
              <thead>
                <tr>
                  <th>Cartão</th>
                  <th>Mês</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {cardMonthly.map((row, i) => {
                  const paid = paidInvoices.some(
                    (p) => p.credit_card_id === row.id && p.invoice_month === row.mes
                  )
                  return (
                    <tr key={i}>
                      <td>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          <CardChip name={row.name} size={22} />
                          {row.name}
                        </span>
                      </td>
                      <td>{row.mes}</td>
                      <td>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                          <span className="amount-expense">{formatCurrency(Number(row.total))}</span>
                          {paid && (
                            <span className="badge" style={{ background: 'var(--success)', fontSize: 11 }}>Pago</span>
                          )}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Linha 2 ── Gastos por categoria */}
        <div className="section">
          <h3 className="section-title">Gastos por categoria</h3>
          <div className="bar-list">
            {byCategory.length === 0 && (
              <p style={{ color: 'var(--text-muted)', padding: '8px 0' }}>Nenhum dado no período.</p>
            )}
            {byCategory.map((item) => {
              const pct = totalExpenses > 0 ? (Number(item.total) / totalExpenses) * 100 : 0
              return (
                <div key={item.name} className="bar-item">
                  <div className="bar-row">
                    <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ width: 10, height: 10, borderRadius: '50%', background: item.color, display: 'inline-block' }} />
                      {item.name}
                    </span>
                    <span className="amount-expense">{formatCurrency(Number(item.total))}</span>
                  </div>
                  <div className="bar-track">
                    <div className="bar-fill expense" style={{ width: `${pct}%`, background: item.color }} />
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Linha 2 ── Evolução do patrimônio */}
        <div className="section">
          <h3 className="section-title">Evolução do patrimônio</h3>
          {patrimony.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', padding: '16px 0' }}>Nenhum dado disponível.</p>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={patrimony} margin={{ top: 4, right: 16, left: 0, bottom: 4 }}>
                <CartesianGrid stroke={GRID_COLOR} strokeDasharray="3 3" />
                <XAxis dataKey="mes" tickFormatter={fmtMonth} tick={{ fill: AXIS_COLOR, fontSize: 12 }} />
                <YAxis tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`} tick={{ fill: AXIS_COLOR, fontSize: 12 }} width={56} />
                <Tooltip content={<CurrencyTooltip />} />
                <Line type="monotone" dataKey="saldo" name="Saldo" stroke={LINE_COLOR} strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 5 }} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

      </div>

      {/* Linha 3 ── Comparação por categoria (full width) */}
      <div className="section full-width" style={{ marginTop: 20 }}>
        <div className="section-header-row">
          <h3 className="section-title" style={{ margin: 0 }}>Comparação por categoria</h3>
          <div className="date-range">
            <input className="form-input filter-input" type="month" value={cmpMonth1} onChange={(e) => setCmpMonth1(e.target.value)} />
            <span>vs</span>
            <input className="form-input filter-input" type="month" value={cmpMonth2} onChange={(e) => setCmpMonth2(e.target.value)} />
          </div>
        </div>
        {comparison.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', padding: '16px 0' }}>Nenhum dado nos períodos selecionados.</p>
        ) : (
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={comparison} margin={{ top: 8, right: 16, left: 0, bottom: 48 }}>
              <CartesianGrid stroke={GRID_COLOR} strokeDasharray="3 3" />
              <XAxis dataKey="name" tick={{ fill: AXIS_COLOR, fontSize: 11 }} interval={0} angle={-35} textAnchor="end" />
              <YAxis tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`} tick={{ fill: AXIS_COLOR, fontSize: 12 }} width={56} />
              <Tooltip content={<CurrencyTooltip />} />
              <Legend formatter={(value) => <span style={{ color: 'var(--text)', fontSize: 12 }}>{value}</span>} wrapperStyle={{ paddingTop: 8 }} />
              <Bar dataKey="total1" name={fmtMonth(cmpMonth1)} fill={BAR1_COLOR} radius={[4, 4, 0, 0]} />
              <Bar dataKey="total2" name={fmtMonth(cmpMonth2)} fill={BAR2_COLOR} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Linha 4 ── Fluxo de dinheiro (Sankey) */}
      <div className="section full-width" style={{ marginTop: 20 }}>
        <h3 className="section-title">Fluxo de dinheiro (receitas → despesas)</h3>
        {sankeyIncome.length === 0 || sankeyExpense.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', padding: '16px 0' }}>
            Sem receitas e despesas suficientes no período para montar o fluxo.
          </p>
        ) : (
          <ResponsiveContainer width="100%" height={360}>
            <Sankey
              data={sankeyData}
              nodePadding={24}
              nodeWidth={12}
              margin={{ top: 8, right: 130, bottom: 8, left: 130 }}
              link={{ stroke: 'var(--border-strong)', strokeOpacity: 0.6 }}
              node={SankeyNode}
            >
              <Tooltip formatter={(value: number) => formatCurrency(value)} contentStyle={TOOLTIP_STYLE} />
            </Sankey>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  )
}
