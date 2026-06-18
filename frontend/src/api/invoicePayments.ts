import api from './axios'

interface PayInvoicePayload {
  credit_card_id: number
  account_id: number
  category_id: number
  invoice_month: string
  amount: number
  paid_at: string
}

export const payInvoice = (data: PayInvoicePayload) =>
  api.post('/card-invoice-payments', data)

export const unpayInvoice = (id: number) =>
  api.delete(`/card-invoice-payments/${id}`)
