import api from './axios'
import type {
  ExpenseByCategory, AccountBalance, AccountBalanceAsOf, CardExpenseByMonth, MonthSummary, CardInvoice,
  PatrimonyPoint, CategoryComparison, UpcomingInvoice,
} from '../types'

export const getExpensesByCategory = (startDate: string, endDate: string) =>
  api.get<{ data: ExpenseByCategory[] }>('/reports/expenses-by-category', {
    params: { start_date: startDate, end_date: endDate },
  })

export const getIncomeByCategory = (startDate: string, endDate: string) =>
  api.get<{ data: ExpenseByCategory[] }>('/reports/income-by-category', {
    params: { start_date: startDate, end_date: endDate },
  })

export const getBalanceByAccount = () =>
  api.get<{ data: AccountBalance[] }>('/reports/balance-by-account')

export const getBalanceByAccountAsOf = (month: string) =>
  api.get<{ data: AccountBalanceAsOf[] }>('/reports/balance-by-account-as-of', {
    params: { month },
  })

export const getCardExpensesByMonth = (creditCardId?: number) =>
  api.get<{ data: CardExpenseByMonth[] }>('/reports/card-expenses-by-month', {
    params: creditCardId ? { credit_card_id: creditCardId } : undefined,
  })

export const getCardInvoice = (creditCardId: number, month: string) =>
  api.get<{ data: CardInvoice }>('/reports/card-invoice', {
    params: { credit_card_id: creditCardId, month },
  })

export const getIncomeVsExpenses = (startDate: string, endDate: string) =>
  api.get<{ data: MonthSummary[] }>('/reports/income-vs-expenses', {
    params: { start_date: startDate, end_date: endDate },
  })

export const getPatrimonyEvolution = () =>
  api.get<{ data: PatrimonyPoint[] }>('/reports/patrimony-evolution')

export const getCategoryComparison = (month1: string, month2: string) =>
  api.get<{ data: CategoryComparison[] }>('/reports/category-comparison', {
    params: { month1, month2 },
  })

export const getUpcomingInvoices = () =>
  api.get<{ data: UpcomingInvoice[] }>('/reports/upcoming-invoices')
