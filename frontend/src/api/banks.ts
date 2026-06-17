import api from './axios'
import type { ApiResponse, Bank } from '../types'

export const getBanks = () =>
  api.get<ApiResponse<Bank[]>>('/banks')
