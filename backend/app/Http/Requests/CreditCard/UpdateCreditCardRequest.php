<?php

namespace App\Http\Requests\CreditCard;

use Illuminate\Foundation\Http\FormRequest;

class UpdateCreditCardRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'bank_id'     => ['sometimes', 'integer', 'exists:banks,id'],
            'name'        => ['sometimes', 'string', 'max:255'],
            'limit'       => ['sometimes', 'numeric', 'min:0.01'],
            'closing_day' => ['sometimes', 'integer', 'min:1', 'max:28'],
            'due_day'     => ['sometimes', 'integer', 'min:1', 'max:28'],
        ];
    }
}
