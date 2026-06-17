import api from './axios'
import type { RecurringTransaction } from '../types'

export const getRecurring = () =>
  api.get<{ data: RecurringTransaction[] }>('/recurring-transactions')

export const createRecurring = (data: {
  category_id: number
  account_id?: number | null
  credit_card_id?: number | null
  type: 'income' | 'expense'
  amount: number
  description: string
  day_of_month: number
  active?: boolean
}) => api.post<{ data: RecurringTransaction }>('/recurring-transactions', data)

export const updateRecurring = (id: number, data: Partial<{
  description: string; amount: number; day_of_month: number; active: boolean; category_id: number
}>) => api.put<{ data: RecurringTransaction }>(`/recurring-transactions/${id}`, data)

export const deleteRecurring = (id: number) =>
  api.delete(`/recurring-transactions/${id}`)

export const generateOne = (id: number) =>
  api.post<{ data: unknown }>(`/recurring-transactions/${id}/generate`)

export const generateAll = () =>
  api.post<{ data: { generated: number; pending: number } }>('/recurring-transactions/generate-all')
