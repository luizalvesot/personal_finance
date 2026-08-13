<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Budget;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class BudgetController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $userId = $request->user()->id;
        $start = now()->startOfMonth()->toDateString();
        $end = now()->endOfMonth()->toDateString();

        $data = DB::table('budgets as b')
            ->join('categories as c', 'b.category_id', '=', 'c.id')
            ->leftJoin('transactions as t', function ($join) use ($userId, $start, $end) {
                $join->on('t.category_id', '=', 'b.category_id')
                    ->where('t.user_id', $userId)
                    ->where('t.type', 'expense')
                    ->whereBetween('t.transaction_date', [$start, $end]);
            })
            ->where('b.user_id', $userId)
            ->whereNull('c.deleted_at')
            ->groupBy('b.id', 'b.amount', 'c.id', 'c.name', 'c.color')
            ->orderBy('c.name')
            ->select('b.id', 'b.category_id', 'c.name', 'c.color', 'b.amount as budget', DB::raw('COALESCE(SUM(t.amount), 0) as spent'))
            ->get();

        return response()->json(['data' => $data]);
    }

    public function upsert(Request $request): JsonResponse
    {
        $request->validate([
            'category_id' => ['required', 'integer'],
            'amount'      => ['required', 'numeric', 'min:0.01'],
        ]);

        $category = \App\Models\Category::where('user_id', $request->user()->id)->findOrFail($request->category_id);

        $budget = Budget::updateOrCreate(
            ['user_id' => $request->user()->id, 'category_id' => $category->id],
            ['amount' => $request->amount]
        );

        return response()->json(['data' => $budget], $budget->wasRecentlyCreated ? 201 : 200);
    }

    public function destroy(Request $request, Budget $budget): JsonResponse
    {
        abort_if($budget->user_id !== $request->user()->id, 403);
        $budget->delete();
        return response()->json(null, 204);
    }
}
