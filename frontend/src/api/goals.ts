import api from './axios'
import type { Goal } from '../types'

export const getGoals = () =>
  api.get<{ data: Goal[] }>('/goals')

export const createGoal = (data: { name: string; target_amount: number; saved_amount?: number; target_date?: string | null }) =>
  api.post<{ data: Goal }>('/goals', data)

export const updateGoal = (id: number, data: Partial<{ name: string; target_amount: number; saved_amount: number; target_date: string | null }>) =>
  api.put<{ data: Goal }>(`/goals/${id}`, data)

export const deleteGoal = (id: number) =>
  api.delete(`/goals/${id}`)
