import api from './axios'
import type { ApiResponse, PaginatedResponse, Transaction } from '../types'

export interface TransactionFilters {
  type?: 'income' | 'expense'
  category_id?: number
  account_id?: number
  credit_card_id?: number
  period?: string
}

export interface TransactionSort {
  sort?: 'date' | 'description' | 'category' | 'account' | 'amount'
  dir?: 'asc' | 'desc'
}

export const getTransactions = (filters?: TransactionFilters) =>
  api.get<ApiResponse<Transaction[]>>('/transactions', { params: filters })

export const getTransactionsPage = (
  page: number,
  perPage: number,
  filters?: TransactionFilters & TransactionSort,
) =>
  api.get<PaginatedResponse<Transaction[]>>('/transactions', {
    params: { ...filters, page, per_page: perPage },
  })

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

export const uploadReceipt = (transactionId: number, file: File) => {
  const formData = new FormData()
  formData.append('receipt', file)
  return api.post<{ data: { has_receipt: boolean; receipt_original_name: string } }>(
    `/transactions/${transactionId}/receipt`,
    formData,
    { headers: { 'Content-Type': undefined } },
  )
}

export const deleteReceipt = (transactionId: number) =>
  api.delete(`/transactions/${transactionId}/receipt`)

export const getReceipt = (transactionId: number) =>
  api.get<Blob>(`/transactions/${transactionId}/receipt`, { responseType: 'blob' })

export const suggestCategory = (description: string, type?: 'income' | 'expense') =>
  api.get<{ data: { id: number; name: string; color: string; type: string } | null }>(
    '/transactions/suggest-category',
    { params: { description, ...(type ? { type } : {}) } }
  )
