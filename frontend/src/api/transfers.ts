import api from './axios'

export interface TransferPayload {
  from_account_id: number
  to_account_id: number
  amount: number
  description?: string
  transfer_date: string
}

export const getTransfers = () => api.get('/transfers')
export const createTransfer = (data: TransferPayload) => api.post('/transfers', data)
export const deleteTransfer = (id: number) => api.delete(`/transfers/${id}`)
