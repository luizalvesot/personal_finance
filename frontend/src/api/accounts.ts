import api from './axios'
import type { ApiResponse, Account } from '../types'

export const getAccounts = () =>
  api.get<ApiResponse<Account[]>>('/accounts')

export const createAccount = (data: { bank_id: number; name: string; type: string; initial_balance?: number }) =>
  api.post<ApiResponse<Account>>('/accounts', data)

export const updateAccount = (id: number, data: Partial<{ bank_id: number; name: string; type: string; initial_balance: number }>) =>
  api.put<ApiResponse<Account>>(`/accounts/${id}`, data)

export const deleteAccount = (id: number) =>
  api.delete(`/accounts/${id}`)
