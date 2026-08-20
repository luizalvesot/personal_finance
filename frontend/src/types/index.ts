export interface Transfer {
  id: number
  from_account_id: number
  to_account_id: number
  from_account: string
  to_account: string
  amount: string
  description: string | null
  transfer_date: string
}

export interface User {
  id: number
  name: string
  email: string
  email_verified_at: string | null
  two_factor_enabled: boolean
  created_at: string
  deletion_requested_at: string | null
  deletion_scheduled_for: string | null
  preference?: {
    theme: 'light' | 'dark'
    updated_at: string
  }
}

export interface Bank {
  id: number
  name: string
  code: string
}

export interface Account {
  id: number
  bank_id: number
  name: string
  type: 'checking' | 'savings' | 'cash' | 'investment'
  initial_balance: string
  created_at: string
  bank: Bank
}

export interface CreditCard {
  id: number
  bank_id: number
  name: string
  limit: string
  closing_day: number
  due_day: number
  created_at: string
  bank: Bank
}

export interface Category {
  id: number
  name: string
  type: 'income' | 'expense'
  color: string
  created_at: string
  transactions_count?: number
}

export interface Transaction {
  id: number
  type: 'income' | 'expense'
  amount: string
  description: string
  transaction_date: string
  invoice_month: string
  created_at: string
  category_id: number
  account_id: number | null
  credit_card_id: number | null
  is_recurring: boolean
  has_receipt: boolean
  receipt_original_name: string | null
  category: Category
  account?: Account
  credit_card?: CreditCard
}

export interface ApiResponse<T> {
  data: T
}

export interface PaginatedResponse<T> {
  data: T
  meta: {
    current_page: number
    last_page: number
    per_page: number
    total: number
  }
}

export interface AuthResponse {
  user: User
}

export interface TwoFactorRequiredResponse {
  two_factor: true
}

export type LoginResponse = AuthResponse | TwoFactorRequiredResponse

// Report types
export interface ExpenseByCategory {
  category_id: number
  name: string
  color: string
  total: string
}

export interface AccountBalance {
  id: number
  name: string
  initial_balance: string
  current_balance: string
}

export interface AccountBalanceAsOf {
  id: number
  name: string
  initial_balance: string
  balance_as_of: string
}

export interface CardExpenseByMonth {
  id: number
  name: string
  mes: string
  total: string
}

export interface MonthSummary {
  mes: string
  receitas: string
  despesas: string
}

export interface CardInvoice {
  period: { start: string; end: string }
  total: number
  transactions: {
    description: string
    amount: string
    transaction_date: string
    category: string
  }[]
}

export interface PatrimonyPoint {
  mes: string
  saldo: number
}

export interface CategoryComparison {
  name: string
  color: string
  total1: number
  total2: number
}

export interface UpcomingInvoice {
  id: number
  name: string
  due_date: string
  days_until_due: number
  invoice_month: string
  invoice_total: number
  paid: boolean
  payment_id: number | null
}

export interface BudgetStatus {
  id: number
  category_id: number
  name: string
  color: string
  budget: string
  spent: string
}

export interface Goal {
  id: number
  name: string
  target_amount: string
  saved_amount: string
  target_date: string | null
  created_at: string
  updated_at: string
}

export interface RecurringTransaction {
  id: number
  category_id: number
  account_id: number | null
  credit_card_id: number | null
  type: 'income' | 'expense'
  amount: string
  description: string
  day_of_month: number
  active: boolean
  generated_this_month: boolean
  category?: Category
  account?: Account
  credit_card?: CreditCard
}
