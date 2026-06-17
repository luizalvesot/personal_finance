<?php

namespace App\Services;

use App\Models\CreditCard;
use App\Models\User;

class CreditCardService
{
    public function create(User $user, array $data): CreditCard
    {
        return $user->creditCards()->create($data);
    }

    public function update(CreditCard $creditCard, array $data): CreditCard
    {
        $creditCard->update($data);
        return $creditCard->fresh('bank');
    }
}
