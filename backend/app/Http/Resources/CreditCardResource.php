<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CreditCardResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id'          => $this->id,
            'bank_id'     => $this->bank_id,
            'name'        => $this->name,
            'limit'       => $this->limit,
            'closing_day' => $this->closing_day,
            'due_day'     => $this->due_day,
            'created_at'  => $this->created_at,
            'bank'        => new BankResource($this->whenLoaded('bank')),
        ];
    }
}
