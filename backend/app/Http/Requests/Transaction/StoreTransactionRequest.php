<?php

namespace App\Http\Requests\Transaction;

use App\Models\Category;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;
use Illuminate\Validation\Rule;

class StoreTransactionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $userId = $this->user()->id;

        return [
            'category_id'      => ['required', 'integer', Rule::exists('categories', 'id')->where('user_id', $userId)->whereNull('deleted_at')],
            'account_id'       => ['nullable', 'integer', Rule::exists('accounts', 'id')->where('user_id', $userId)->whereNull('deleted_at')],
            'credit_card_id'   => ['nullable', 'integer', Rule::exists('credit_cards', 'id')->where('user_id', $userId)->whereNull('deleted_at')],
            'type'             => ['required', 'in:income,expense'],
            'amount'           => ['required', 'numeric', 'min:0.01'],
            'description'      => ['required', 'string', 'max:255'],
            'transaction_date' => ['required', 'date'],
            'installments'     => ['nullable', 'integer', 'min:2', 'max:48'],
        ];
    }

    public function after(): array
    {
        return [
            function (Validator $validator) {
                $accountId    = $this->input('account_id');
                $creditCardId = $this->input('credit_card_id');

                if ($accountId && $creditCardId) {
                    $validator->errors()->add('account_id', 'Informe apenas account_id ou credit_card_id, não ambos.');
                }

                if (!$accountId && !$creditCardId) {
                    $validator->errors()->add('account_id', 'Informe account_id ou credit_card_id.');
                }

                if ($this->input('type') && $this->input('category_id') && !$validator->errors()->has('category_id')) {
                    $category = Category::find($this->input('category_id'));
                    if ($category && $category->type !== $this->input('type')) {
                        $validator->errors()->add('category_id', 'A categoria deve ser do mesmo tipo da transação.');
                    }
                }
            },
        ];
    }
}
