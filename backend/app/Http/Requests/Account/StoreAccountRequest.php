<?php

namespace App\Http\Requests\Account;

use Illuminate\Foundation\Http\FormRequest;

class StoreAccountRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'bank_id'         => ['required', 'integer', 'exists:banks,id'],
            'name'            => ['required', 'string', 'max:255'],
            'type'            => ['required', 'in:checking,savings,cash,investment'],
            'initial_balance' => ['sometimes', 'numeric', 'min:0'],
        ];
    }
}
