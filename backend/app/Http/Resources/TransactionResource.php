<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class TransactionResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id'               => $this->id,
            'type'             => $this->type,
            'amount'           => $this->amount,
            'description'      => $this->description,
            'transaction_date' => $this->transaction_date,
            'invoice_month'    => $this->resolveInvoiceMonth(),
            'created_at'       => $this->created_at,
            'category_id'      => $this->category_id,
            'account_id'       => $this->account_id,
            'credit_card_id'   => $this->credit_card_id,
            'is_recurring'     => $this->recurring_transaction_id !== null,
            'has_receipt'      => $this->receipt_path !== null,
            'receipt_original_name' => $this->receipt_original_name,
            'category'         => new CategoryResource($this->whenLoaded('category')),
            'account'          => new AccountResource($this->whenLoaded('account')),
            'credit_card'      => new CreditCardResource($this->whenLoaded('creditCard')),
        ];
    }

    private function resolveInvoiceMonth(): string
    {
        // Extrai ano/mês/dia da string para evitar ambiguidades do cast Carbon
        $raw  = $this->transaction_date instanceof \Carbon\Carbon
            ? $this->transaction_date->format('Y-m-d')
            : (string) $this->transaction_date;

        [$year, $month, $day] = array_map('intval', explode('-', substr($raw, 0, 10)));

        if ($this->credit_card_id && $this->relationLoaded('creditCard') && $this->creditCard) {
            $closingDay = (int) $this->creditCard->closing_day;
            if ($day > $closingDay) {
                if ($month === 12) {
                    return ($year + 1) . '-01';
                }
                return $year . '-' . str_pad($month + 1, 2, '0', STR_PAD_LEFT);
            }
        }

        return $year . '-' . str_pad($month, 2, '0', STR_PAD_LEFT);
    }
}
