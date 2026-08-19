<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\ReportService;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ExportController extends Controller
{
    public function __construct(private ReportService $reportService) {}

    public function transactionsCsv(Request $request): StreamedResponse
    {
        $query = $request->user()
            ->transactions()
            ->with(['category', 'account', 'creditCard'])
            ->orderBy('transaction_date', 'desc');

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

        $filename = 'transacoes-' . now()->format('Y-m-d') . '.csv';

        return response()->streamDownload(function () use ($query) {
            $handle = fopen('php://output', 'w');
            fwrite($handle, "\xEF\xBB\xBF"); // BOM — acentuação abre corretamente no Excel
            fputcsv($handle, ['Data', 'Descrição', 'Categoria', 'Tipo', 'Conta/Cartão', 'Valor'], ';');

            $query->chunk(500, function ($transactions) use ($handle) {
                foreach ($transactions as $t) {
                    fputcsv($handle, [
                        $t->transaction_date->format('d/m/Y'),
                        $t->description,
                        $t->category?->name ?? '',
                        $t->type === 'income' ? 'Receita' : 'Despesa',
                        $t->creditCard?->name ?? $t->account?->name ?? '',
                        number_format((float) $t->amount, 2, ',', '.'),
                    ], ';');
                }
            });

            fclose($handle);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    public function reportPdf(Request $request)
    {
        $request->validate([
            'start_date' => ['required', 'date'],
            'end_date'   => ['required', 'date', 'after_or_equal:start_date'],
        ]);

        $userId    = $request->user()->id;
        $startDate = $request->input('start_date');
        $endDate   = $request->input('end_date');

        $pdf = Pdf::loadView('pdf.report', [
            'user'               => $request->user(),
            'startDate'          => $startDate,
            'endDate'            => $endDate,
            'generatedAt'        => now(),
            'expensesByCategory' => $this->reportService->expensesByCategory($userId, $startDate, $endDate),
            'incomeVsExpenses'   => $this->reportService->incomeVsExpenses($userId, $startDate, $endDate),
        ]);

        return $pdf->download("relatorio-{$startDate}-a-{$endDate}.pdf");
    }
}
