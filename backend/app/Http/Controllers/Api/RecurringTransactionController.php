<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Account;
use App\Models\Category;
use App\Models\CreditCard;
use App\Models\RecurringTransaction;
use App\Models\Transaction;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class RecurringTransactionController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $userId = $request->user()->id;
        $currentMonth = now()->format('Y-m');

        $recurring = RecurringTransaction::where('user_id', $userId)
            ->with(['category', 'account', 'creditCard'])
            ->orderBy('day_of_month')
            ->get();

        $generatedIds = Transaction::where('user_id', $userId)
            ->whereNotNull('recurring_transaction_id')
            ->whereRaw("TO_CHAR(transaction_date, 'YYYY-MM') = ?", [$currentMonth])
            ->pluck('recurring_transaction_id')
            ->toArray();

        $data = $recurring->map(fn($r) => array_merge($r->toArray(), [
            'generated_this_month' => in_array($r->id, $generatedIds),
        ]));

        return response()->json(['data' => $data]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'category_id'    => ['required', 'integer'],
            'account_id'     => ['nullable', 'integer'],
            'credit_card_id' => ['nullable', 'integer'],
            'type'           => ['required', 'in:income,expense'],
            'amount'         => ['required', 'numeric', 'min:0.01'],
            'description'    => ['required', 'string', 'max:255'],
            'day_of_month'   => ['required', 'integer', 'min:1', 'max:28'],
            'active'         => ['sometimes', 'boolean'],
        ]);

        $category = Category::where('user_id', $request->user()->id)->findOrFail($data['category_id']);
        abort_if($category->type !== $data['type'], 422, 'A categoria deve ser do mesmo tipo da transação recorrente.');

        if (!empty($data['account_id'])) {
            Account::where('user_id', $request->user()->id)->findOrFail($data['account_id']);
        }

        if (!empty($data['credit_card_id'])) {
            CreditCard::where('user_id', $request->user()->id)->findOrFail($data['credit_card_id']);
        }

        $recurring = RecurringTransaction::create(array_merge($data, ['user_id' => $request->user()->id]));

        return response()->json(['data' => $recurring->load(['category', 'account', 'creditCard'])], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $recurring = RecurringTransaction::findOrFail($id);
        abort_if($recurring->user_id !== $request->user()->id, 403);

        $data = $request->validate([
            'description'  => ['sometimes', 'string', 'max:255'],
            'amount'       => ['sometimes', 'numeric', 'min:0.01'],
            'day_of_month' => ['sometimes', 'integer', 'min:1', 'max:28'],
            'active'       => ['sometimes', 'boolean'],
            'category_id'  => ['sometimes', 'integer'],
        ]);

        if (isset($data['category_id'])) {
            $category = Category::where('user_id', $request->user()->id)->findOrFail($data['category_id']);
            abort_if($category->type !== $recurring->type, 422, 'A categoria deve ser do mesmo tipo da transação recorrente.');
        }

        $recurring->update($data);

        return response()->json(['data' => $recurring->fresh(['category', 'account', 'creditCard'])]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $recurring = RecurringTransaction::findOrFail($id);
        abort_if($recurring->user_id !== $request->user()->id, 403);
        $recurring->delete();
        return response()->json(null, 204);
    }

    public function generate(Request $request, int $id): JsonResponse
    {
        $userId = $request->user()->id;
        $recurring = RecurringTransaction::findOrFail($id);
        abort_if($recurring->user_id !== $userId, 403);
        $currentMonth = now()->format('Y-m');

        $exists = Transaction::where('user_id', $userId)
            ->where('recurring_transaction_id', $recurring->id)
            ->whereRaw("TO_CHAR(transaction_date, 'YYYY-MM') = ?", [$currentMonth])
            ->exists();

        if ($exists) {
            return response()->json(['message' => 'Já gerado para o mês atual.'], 422);
        }

        $day = min($recurring->day_of_month, now()->daysInMonth);
        $date = now()->setDay($day)->toDateString();

        $transaction = Transaction::create([
            'user_id'                  => $userId,
            'category_id'              => $recurring->category_id,
            'account_id'               => $recurring->account_id,
            'credit_card_id'           => $recurring->credit_card_id,
            'type'                     => $recurring->type,
            'amount'                   => $recurring->amount,
            'description'              => $recurring->description,
            'transaction_date'         => $date,
            'recurring_transaction_id' => $recurring->id,
        ]);

        return response()->json(['data' => $transaction], 201);
    }

    public function generateAll(Request $request): JsonResponse
    {
        $userId = $request->user()->id;
        $currentMonth = now()->format('Y-m');

        $allRecurring = RecurringTransaction::where('user_id', $userId)->where('active', true)->get();

        $generatedIds = Transaction::where('user_id', $userId)
            ->whereNotNull('recurring_transaction_id')
            ->whereRaw("TO_CHAR(transaction_date, 'YYYY-MM') = ?", [$currentMonth])
            ->pluck('recurring_transaction_id')
            ->toArray();

        $pending = $allRecurring->filter(fn($r) => !in_array($r->id, $generatedIds));
        $count = 0;

        foreach ($pending as $recurring) {
            $day = min($recurring->day_of_month, now()->daysInMonth);
            $date = now()->setDay($day)->toDateString();

            Transaction::create([
                'user_id'                  => $userId,
                'category_id'              => $recurring->category_id,
                'account_id'               => $recurring->account_id,
                'credit_card_id'           => $recurring->credit_card_id,
                'type'                     => $recurring->type,
                'amount'                   => $recurring->amount,
                'description'              => $recurring->description,
                'transaction_date'         => $date,
                'recurring_transaction_id' => $recurring->id,
            ]);
            $count++;
        }

        return response()->json(['data' => ['generated' => $count, 'pending' => $pending->count()]]);
    }
}
