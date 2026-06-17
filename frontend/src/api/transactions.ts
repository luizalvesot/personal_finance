import api from './axios'
import type { ApiResponse, Transaction } from '../types'

export interface TransactionFilters {
  type?: 'income' | 'expense'
  category_id?: number
  account_id?: number
  credit_card_id?: number
  period?: string
}

export const getTransactions = (filters?: TransactionFilters) =>
  api.get<ApiResponse<Transaction[]>>('/transactions', { params: filters })

export const createTransaction = (data: {
  category_id: number
  account_id?: number | null
  credit_card_id?: number | null
  type: 'income' | 'expense'
  amount: number
  description: string
  transaction_date: string
  installments?: number
}) => api.post<ApiResponse<Transaction>>('/transactions', data)

export const updateTransaction = (id: number, data: Partial<{
  category_id: number
  account_id: number | null
  credit_card_id: number | null
  type: 'income' | 'expense'
  amount: number
  description: string
  transaction_date: string
}>) => api.put<ApiResponse<Transaction>>(`/transactions/${id}`, data)

export const deleteTransaction = (id: number) =>
  api.delete(`/transactions/${id}`)

export const suggestCategory = (description: string, type?: 'income' | 'expense') =>
  api.get<{ data: { id: number; name: string; color: string; type: string } | null }>(
    '/transactions/suggest-category',
    { params: { description, ...(type ? { type } : {}) } }
  )
