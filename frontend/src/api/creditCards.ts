import api from './axios'
import type { ApiResponse, CreditCard } from '../types'

export const getCreditCards = () =>
  api.get<ApiResponse<CreditCard[]>>('/credit-cards')

export const createCreditCard = (data: { bank_id: number; name: string; limit: number; closing_day: number; due_day: number }) =>
  api.post<ApiResponse<CreditCard>>('/credit-cards', data)

export const updateCreditCard = (id: number, data: Partial<{ bank_id: number; name: string; limit: number; closing_day: number; due_day: number }>) =>
  api.put<ApiResponse<CreditCard>>(`/credit-cards/${id}`, data)

export const deleteCreditCard = (id: number) =>
  api.delete(`/credit-cards/${id}`)
