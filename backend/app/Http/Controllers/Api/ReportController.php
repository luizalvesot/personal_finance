<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\ReportService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ReportController extends Controller
{
    public function __construct(private ReportService $service) {}

    public function expensesByCategory(Request $request): JsonResponse
    {
        $request->validate([
            'start_date' => ['required', 'date'],
            'end_date'   => ['required', 'date', 'after_or_equal:start_date'],
        ]);

        $data = $this->service->expensesByCategory(
            $request->user()->id,
            $request->start_date,
            $request->end_date,
        );

        return response()->json(['data' => $data]);
    }

    public function incomeByCategory(Request $request): JsonResponse
    {
        $request->validate([
            'start_date' => ['required', 'date'],
            'end_date'   => ['required', 'date', 'after_or_equal:start_date'],
        ]);

        $data = $this->service->incomeByCategory(
            $request->user()->id,
            $request->start_date,
            $request->end_date,
        );

        return response()->json(['data' => $data]);
    }

    public function balanceByAccount(Request $request): JsonResponse
    {
        $data = $this->service->balanceByAccount($request->user()->id);
        return response()->json(['data' => $data]);
    }

    public function balanceByAccountAsOf(Request $request): JsonResponse
    {
        $request->validate([
            'month' => ['required', 'date_format:Y-m'],
        ]);

        $asOfDate = Carbon::createFromFormat('Y-m', $request->month)->endOfMonth()->toDateString();

        $data = $this->service->balanceByAccountAsOf($request->user()->id, $asOfDate);

        return response()->json(['data' => $data]);
    }

    public function cardExpensesByMonth(Request $request): JsonResponse
    {
        $request->validate([
            'credit_card_id' => ['sometimes', 'integer', 'exists:credit_cards,id'],
        ]);

        $data = $this->service->cardExpensesByMonth(
            $request->user()->id,
            $request->integer('credit_card_id') ?: null,
        );

        return response()->json(['data' => $data]);
    }

    public function cardInvoice(Request $request): JsonResponse
    {
        $request->validate([
            'credit_card_id' => ['required', 'integer', 'exists:credit_cards,id'],
            'month'          => ['required', 'date_format:Y-m'],
        ]);

        $data = $this->service->cardInvoice(
            $request->user()->id,
            $request->integer('credit_card_id'),
            $request->month,
        );

        return response()->json(['data' => $data]);
    }

    public function incomeVsExpenses(Request $request): JsonResponse
    {
        $request->validate([
            'start_date' => ['required', 'date'],
            'end_date'   => ['required', 'date', 'after_or_equal:start_date'],
        ]);

        $data = $this->service->incomeVsExpenses(
            $request->user()->id,
            $request->start_date,
            $request->end_date,
        );

        return response()->json(['data' => $data]);
    }

    public function patrimonyEvolution(Request $request): JsonResponse
    {
        $data = $this->service->patrimonyEvolution($request->user()->id);
        return response()->json(['data' => $data]);
    }

    public function categoryComparison(Request $request): JsonResponse
    {
        $request->validate([
            'month1' => ['required', 'date_format:Y-m'],
            'month2' => ['required', 'date_format:Y-m'],
        ]);

        $data = $this->service->categoryComparison(
            $request->user()->id,
            $request->month1,
            $request->month2,
        );

        return response()->json(['data' => $data]);
    }

    public function upcomingInvoices(Request $request): JsonResponse
    {
        $data = $this->service->upcomingInvoices($request->user()->id);
        return response()->json(['data' => $data]);
    }
}
