<?php

namespace App\Http\Requests\CreditCard;

use Illuminate\Foundation\Http\FormRequest;

class StoreCreditCardRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'bank_id'     => ['required', 'integer', 'exists:banks,id'],
            'name'        => ['required', 'string', 'max:255'],
            'limit'       => ['required', 'numeric', 'min:0.01'],
            'closing_day' => ['required', 'integer', 'min:1', 'max:28'],
            'due_day'     => ['required', 'integer', 'min:1', 'max:28'],
        ];
    }
}
