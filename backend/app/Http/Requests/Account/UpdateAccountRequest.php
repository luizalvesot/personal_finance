<?php

namespace App\Http\Requests\Account;

use Illuminate\Foundation\Http\FormRequest;

class UpdateAccountRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'bank_id'         => ['sometimes', 'integer', 'exists:banks,id'],
            'name'            => ['sometimes', 'string', 'max:255'],
            'type'            => ['sometimes', 'in:checking,savings,cash,investment'],
            'initial_balance' => ['sometimes', 'numeric', 'min:0'],
        ];
    }
}
