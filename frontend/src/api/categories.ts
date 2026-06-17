import api from './axios'
import type { ApiResponse, Category } from '../types'

export const getCategories = () =>
  api.get<ApiResponse<Category[]>>('/categories')

export const createCategory = (data: { name: string; type: 'income' | 'expense'; color: string }) =>
  api.post<ApiResponse<Category>>('/categories', data)

export const updateCategory = (id: number, data: Partial<{ name: string; type: 'income' | 'expense'; color: string }>) =>
  api.put<ApiResponse<Category>>(`/categories/${id}`, data)

export const deleteCategory = (id: number) =>
  api.delete(`/categories/${id}`)
