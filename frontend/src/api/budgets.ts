import api from './axios'
import type { BudgetStatus } from '../types'

export const getBudgets = () =>
  api.get<{ data: BudgetStatus[] }>('/budgets')

export const upsertBudget = (category_id: number, amount: number) =>
  api.put<{ data: { id: number; category_id: number; amount: string } }>('/budgets', { category_id, amount })

export const deleteBudget = (id: number) =>
  api.delete(`/budgets/${id}`)
