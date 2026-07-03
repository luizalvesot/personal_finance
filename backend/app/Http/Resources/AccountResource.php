<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AccountResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id'              => $this->id,
            'bank_id'         => $this->bank_id,
            'name'            => $this->name,
            'type'            => $this->type,
            'initial_balance' => $this->initial_balance,
            'created_at'      => $this->created_at,
            'bank'            => new BankResource($this->whenLoaded('bank')),
        ];
    }
}
