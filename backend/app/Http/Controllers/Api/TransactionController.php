<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Transaction\StoreTransactionRequest;
use App\Http\Requests\Transaction\UpdateTransactionRequest;
use App\Http\Resources\TransactionResource;
use App\Models\Transaction;
use App\Services\TransactionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class TransactionController extends Controller
{
    public function __construct(private TransactionService $service) {}

    public function index(Request $request): JsonResponse
    {
        $query = $request->user()
            ->transactions()
            ->with(['category', 'account', 'creditCard']);

        if ($request->filled('type')) {
            $query->where('type', $request->type);
        }
        if ($request->filled('category_id')) {
            $query->where('category_id', $request->category_id);
        }
        if ($request->filled('account_id')) {
            $query->where('account_id', $request->account_id);
        }
        if ($request->filled('credit_card_id')) {
            $query->where('credit_card_id', $request->credit_card_id);
        }
        if ($request->filled('period')) {
            $query->whereRaw("TO_CHAR(transaction_date, 'YYYY-MM') = ?", [$request->period]);
        }

        $dir = $request->input('dir') === 'asc' ? 'asc' : 'desc';

        switch ($request->input('sort', 'date')) {
            case 'description':
                $query->orderBy('transactions.description', $dir);
                break;
            case 'amount':
                $query->orderBy('transactions.amount', $dir);
                break;
            case 'category':
                $query->select('transactions.*')
                    ->leftJoin('categories', 'categories.id', '=', 'transactions.category_id')
                    ->orderBy('categories.name', $dir);
                break;
            case 'account':
                $query->select('transactions.*')
                    ->leftJoin('accounts', 'accounts.id', '=', 'transactions.account_id')
                    ->leftJoin('credit_cards', 'credit_cards.id', '=', 'transactions.credit_card_id')
                    ->orderByRaw('COALESCE(accounts.name, credit_cards.name) ' . $dir);
                break;
            default:
                $query->orderBy('transactions.transaction_date', $dir);
                break;
        }

        $query->orderBy('transactions.id', $dir);

        if ($request->filled('page')) {
            $perPage = max(1, min($request->integer('per_page', 30), 100));
            return TransactionResource::collection($query->paginate($perPage))->response();
        }

        return TransactionResource::collection($query->get())->response();
    }

    public function store(StoreTransactionRequest $request): JsonResponse
    {
        $transaction = $this->service->create($request->user(), $request->validated());
        return (new TransactionResource($transaction->load(['category', 'account', 'creditCard'])))->response()->setStatusCode(201);
    }

    public function show(Request $request, Transaction $transaction): JsonResponse
    {
        $this->authorize('view', $transaction);
        return (new TransactionResource($transaction->load(['category', 'account', 'creditCard'])))->response();
    }

    public function update(UpdateTransactionRequest $request, Transaction $transaction): JsonResponse
    {
        $this->authorize('update', $transaction);
        $transaction = $this->service->update($transaction, $request->validated());
        return (new TransactionResource($transaction))->response();
    }

    public function destroy(Request $request, Transaction $transaction): JsonResponse
    {
        $this->authorize('delete', $transaction);
        $transaction->delete();
        return response()->json(null, 204);
    }

    public function suggestCategory(Request $request): JsonResponse
    {
        $request->validate([
            'description' => ['required', 'string', 'min:3'],
            'type'        => ['sometimes', 'in:income,expense'],
        ]);

        $query = DB::table('transactions as t')
            ->join('categories as c', 't.category_id', '=', 'c.id')
            ->where('t.user_id', $request->user()->id)
            ->where('t.description', 'ilike', '%' . $request->description . '%')
            ->groupBy('c.id', 'c.name', 'c.color', 'c.type')
            ->orderByDesc(DB::raw('COUNT(*)'))
            ->select('c.id', 'c.name', 'c.color', 'c.type', DB::raw('COUNT(*) as freq'));

        if ($request->filled('type')) {
            $query->where('t.type', $request->type);
        }

        $suggestion = $query->first();
        return response()->json(['data' => $suggestion]);
    }
}
