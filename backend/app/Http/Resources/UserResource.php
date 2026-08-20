<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class UserResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id'                 => $this->id,
            'name'               => $this->name,
            'email'              => $this->email,
            'email_verified_at'  => $this->email_verified_at,
            'two_factor_enabled' => $this->hasTwoFactorEnabled(),
            'created_at'         => $this->created_at,
            'deletion_requested_at' => $this->deletion_requested_at,
            'deletion_scheduled_for' => $this->deletion_requested_at
                ?->copy()->addDays((int) config('finance.account_deletion_grace_days')),
            'preference' => $this->whenLoaded('preference', fn () => [
                'theme'      => $this->preference->theme,
                'updated_at' => $this->preference->updated_at,
            ]),
        ];
    }
}
