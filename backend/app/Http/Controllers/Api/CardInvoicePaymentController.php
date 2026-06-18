<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Account;
use App\Models\CardInvoicePayment;
use App\Models\Category;
use App\Models\CreditCard;
use App\Models\Transaction;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CardInvoicePaymentController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'credit_card_id' => ['required', 'integer'],
            'account_id'     => ['required', 'integer'],
            'category_id'    => ['required', 'integer'],
            'invoice_month'  => ['required', 'string', 'regex:/^\d{4}-\d{2}$/'],
            'amount'         => ['required', 'numeric', 'min:0.01'],
            'paid_at'        => ['required', 'date'],
        ]);

        $userId = auth()->id();

        $card = CreditCard::where('user_id', $userId)->findOrFail($validated['credit_card_id']);
        $account = Account::where('user_id', $userId)->findOrFail($validated['account_id']);
        $category = Category::where('user_id', $userId)
            ->where('type', 'expense')
            ->findOrFail($validated['category_id']);

        $alreadyPaid = CardInvoicePayment::where('user_id', $userId)
            ->where('credit_card_id', $card->id)
            ->where('invoice_month', $validated['invoice_month'])
            ->exists();

        abort_if($alreadyPaid, 422, 'Esta fatura já foi registrada como paga.');

        $payment = DB::transaction(function () use ($validated, $userId, $card, $account, $category) {
            $invoiceLabel = \Carbon\Carbon::createFromFormat('Y-m', $validated['invoice_month'])
                ->translatedFormat('F/Y');

            $transaction = Transaction::create([
                'user_id'          => $userId,
                'category_id'      => $category->id,
                'account_id'       => $account->id,
                'credit_card_id'   => null,
                'type'             => 'expense',
                'amount'           => $validated['amount'],
                'description'      => "Pagamento fatura {$card->name} {$invoiceLabel}",
                'transaction_date' => $validated['paid_at'],
            ]);

            return CardInvoicePayment::create([
                'user_id'        => $userId,
                'credit_card_id' => $card->id,
                'account_id'     => $account->id,
                'transaction_id' => $transaction->id,
                'invoice_month'  => $validated['invoice_month'],
                'amount'         => $validated['amount'],
                'paid_at'        => $validated['paid_at'],
            ]);
        });

        return response()->json(['data' => $payment->fresh()], 201);
    }

    public function destroy(int $id): JsonResponse
    {
        $payment = CardInvoicePayment::where('user_id', auth()->id())->findOrFail($id);

        DB::transaction(function () use ($payment) {
            if ($payment->transaction_id) {
                Transaction::where('user_id', auth()->id())
                    ->where('id', $payment->transaction_id)
                    ->delete();
            }
            $payment->delete();
        });

        return response()->json(null, 204);
    }
}
