<?php

namespace App\Http\Requests\Transaction;

use App\Models\Category;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;
use Illuminate\Validation\Rule;

class UpdateTransactionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $userId = $this->user()->id;

        return [
            'category_id'      => ['sometimes', 'integer', Rule::exists('categories', 'id')->where('user_id', $userId)],
            'account_id'       => ['sometimes', 'nullable', 'integer', Rule::exists('accounts', 'id')->where('user_id', $userId)],
            'credit_card_id'   => ['sometimes', 'nullable', 'integer', Rule::exists('credit_cards', 'id')->where('user_id', $userId)],
            'type'             => ['sometimes', 'in:income,expense'],
            'amount'           => ['sometimes', 'numeric', 'min:0.01'],
            'description'      => ['sometimes', 'string', 'max:255'],
            'transaction_date' => ['sometimes', 'date'],
        ];
    }

    public function after(): array
    {
        return [
            function (Validator $validator) {
                $transaction  = $this->route('transaction');
                $accountId    = $this->has('account_id') ? $this->input('account_id') : $transaction->account_id;
                $creditCardId = $this->has('credit_card_id') ? $this->input('credit_card_id') : $transaction->credit_card_id;

                if ($accountId && $creditCardId) {
                    $validator->errors()->add('account_id', 'Informe apenas account_id ou credit_card_id, não ambos.');
                }

                if (!$accountId && !$creditCardId) {
                    $validator->errors()->add('account_id', 'Informe account_id ou credit_card_id.');
                }

                $type       = $this->input('type', $transaction->type);
                $categoryId = $this->input('category_id', $transaction->category_id);

                if ($type && $categoryId && !$validator->errors()->has('category_id')) {
                    $category = Category::find($categoryId);
                    if ($category && $category->type !== $type) {
                        $validator->errors()->add('category_id', 'A categoria deve ser do mesmo tipo da transação.');
                    }
                }
            },
        ];
    }
}
