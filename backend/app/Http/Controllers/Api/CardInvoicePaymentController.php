<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Account;
use App\Models\CardInvoicePayment;
use App\Models\CreditCard;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CardInvoicePaymentController extends Controller
{
    public function index(): JsonResponse
    {
        $payments = CardInvoicePayment::where('user_id', auth()->id())
            ->select('credit_card_id', 'account_id', 'invoice_month', 'amount', 'paid_at')
            ->get();

        return response()->json(['data' => $payments]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'credit_card_id' => ['required', 'integer'],
            'account_id'     => ['required', 'integer'],
            'invoice_month'  => ['required', 'string', 'regex:/^\d{4}-\d{2}$/'],
            'amount'         => ['required', 'numeric', 'min:0.01'],
            'paid_at'        => ['required', 'date'],
        ]);

        $userId = auth()->id();

        $card    = CreditCard::where('user_id', $userId)->findOrFail($validated['credit_card_id']);
        $account = Account::where('user_id', $userId)->findOrFail($validated['account_id']);

        $alreadyPaid = CardInvoicePayment::where('user_id', $userId)
            ->where('credit_card_id', $card->id)
            ->where('invoice_month', $validated['invoice_month'])
            ->exists();

        abort_if($alreadyPaid, 422, 'Esta fatura já foi registrada como paga.');

        $payment = CardInvoicePayment::create([
            'user_id'        => $userId,
            'credit_card_id' => $card->id,
            'account_id'     => $account->id,
            'transaction_id' => null,
            'invoice_month'  => $validated['invoice_month'],
            'amount'         => $validated['amount'],
            'paid_at'        => $validated['paid_at'],
        ]);

        return response()->json(['data' => $payment->fresh()], 201);
    }

    public function destroy(int $id): JsonResponse
    {
        $payment = CardInvoicePayment::where('user_id', auth()->id())->findOrFail($id);
        $payment->delete();

        return response()->json(null, 204);
    }
}
