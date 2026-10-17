<?php

namespace App\Services;

use App\Models\CreditCard;
use Carbon\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class ReportService
{
    private const OVERDUE_LOOKBACK_MONTHS = 12;

    public function expensesByCategory(int $userId, string $startDate, string $endDate): Collection
    {
        return DB::table('transactions as t')
            ->join('categories as c', 't.category_id', '=', 'c.id')
            ->where('t.type', 'expense')
            ->where('t.user_id', $userId)
            ->whereBetween('t.transaction_date', [$startDate, $endDate])
            ->groupBy('c.id', 'c.name', 'c.color')
            ->orderByDesc('total')
            ->select('c.id as category_id', 'c.name', 'c.color', DB::raw('SUM(t.amount) AS total'))
            ->get();
    }

    public function incomeByCategory(int $userId, string $startDate, string $endDate): Collection
    {
        return DB::table('transactions as t')
            ->join('categories as c', 't.category_id', '=', 'c.id')
            ->where('t.type', 'income')
            ->where('t.user_id', $userId)
            ->whereBetween('t.transaction_date', [$startDate, $endDate])
            ->groupBy('c.id', 'c.name', 'c.color')
            ->orderByDesc('total')
            ->select('c.id as category_id', 'c.name', 'c.color', DB::raw('SUM(t.amount) AS total'))
            ->get();
    }

    public function balanceByAccount(int $userId): Collection
    {
        return DB::table('accounts as a')
            ->leftJoin('transactions as t', 't.account_id', '=', 'a.id')
            ->where('a.user_id', $userId)
            ->whereNull('a.deleted_at')
            ->groupBy('a.id', 'a.name', 'a.initial_balance')
            ->select('a.id', 'a.name', 'a.initial_balance')
            ->selectRaw("
                    a.initial_balance
                    + COALESCE(SUM(CASE WHEN t.type = 'income' THEN t.amount ELSE 0 END), 0)
                    - COALESCE(SUM(CASE WHEN t.type = 'expense' THEN t.amount ELSE 0 END), 0)
                    + COALESCE((SELECT SUM(tr.amount) FROM transfers tr WHERE tr.to_account_id = a.id AND tr.user_id = ?), 0)
                    - COALESCE((SELECT SUM(tr.amount) FROM transfers tr WHERE tr.from_account_id = a.id AND tr.user_id = ?), 0)
                    - COALESCE((SELECT SUM(cip.amount) FROM card_invoice_payments cip WHERE cip.account_id = a.id AND cip.user_id = ?), 0)
                    AS current_balance
                ", [$userId, $userId, $userId])
            ->get();
    }

    public function balanceByAccountAsOf(int $userId, string $asOfDate): Collection
    {
        return DB::table('accounts as a')
            ->leftJoin('transactions as t', function ($join) use ($asOfDate) {
                $join->on('t.account_id', '=', 'a.id')
                    ->where('t.transaction_date', '<=', $asOfDate);
            })
            ->where('a.user_id', $userId)
            ->whereNull('a.deleted_at')
            ->groupBy('a.id', 'a.name', 'a.initial_balance')
            ->selectRaw(
                "a.id, a.name, a.initial_balance,
                a.initial_balance
                + COALESCE(SUM(CASE WHEN t.type = 'income' THEN t.amount ELSE 0 END), 0)
                - COALESCE(SUM(CASE WHEN t.type = 'expense' THEN t.amount ELSE 0 END), 0)
                + COALESCE((SELECT SUM(tr.amount) FROM transfers tr WHERE tr.to_account_id = a.id AND tr.user_id = ? AND tr.transfer_date <= ?), 0)
                - COALESCE((SELECT SUM(tr.amount) FROM transfers tr WHERE tr.from_account_id = a.id AND tr.user_id = ? AND tr.transfer_date <= ?), 0)
                - COALESCE((SELECT SUM(cip.amount) FROM card_invoice_payments cip WHERE cip.account_id = a.id AND cip.user_id = ? AND cip.paid_at <= ?), 0)
                AS balance_as_of",
                [$userId, $asOfDate, $userId, $asOfDate, $userId, $asOfDate]
            )
            ->get();
    }

    public function cardExpensesByMonth(int $userId, ?int $creditCardId = null): Collection
    {
        $query = DB::table('transactions as t')
            ->join('credit_cards as cc', 't.credit_card_id', '=', 'cc.id')
            ->where('t.user_id', $userId)
            ->whereNotNull('t.credit_card_id');

        if ($creditCardId) {
            $query->where('t.credit_card_id', $creditCardId);
        }

        return $query
            ->groupBy('cc.id', 'cc.name', 'mes_fatura')
            ->orderByDesc('mes_fatura')
            ->select(
                'cc.id',
                'cc.name',
                DB::raw("
                    CASE
                        WHEN EXTRACT(DAY FROM t.transaction_date)::int <= cc.closing_day
                        THEN TO_CHAR(t.transaction_date, 'YYYY-MM')
                        ELSE TO_CHAR(t.transaction_date + INTERVAL '1 month', 'YYYY-MM')
                    END AS mes_fatura
                "),
                DB::raw('SUM(t.amount) AS total')
            )
            ->get()
            ->map(fn ($row) => (object) [
                'id'    => $row->id,
                'name'  => $row->name,
                'mes'   => $row->mes_fatura,
                'total' => $row->total,
            ]);
    }

    public function cardInvoice(int $userId, int $creditCardId, string $month): array
    {
        $card = CreditCard::where('user_id', $userId)->findOrFail($creditCardId);

        [$year, $monthNum] = array_map('intval', explode('-', $month));

        $lastDayOfMonth    = Carbon::createFromDate($year, $monthNum)->endOfMonth()->day;
        $effectiveClosing  = min($card->closing_day, $lastDayOfMonth);
        $endDate           = Carbon::createFromDate($year, $monthNum, $effectiveClosing);

        $prevMonth         = Carbon::createFromDate($year, $monthNum, 1)->subMonth();
        $lastDayOfPrev     = $prevMonth->endOfMonth()->day;
        $effectivePrevClose = min($card->closing_day, $lastDayOfPrev);
        $startDate         = Carbon::createFromDate($prevMonth->year, $prevMonth->month, $effectivePrevClose)->addDay();

        $transactions = DB::table('transactions as t')
            ->join('categories as c', 't.category_id', '=', 'c.id')
            ->where('t.user_id', $userId)
            ->where('t.credit_card_id', $creditCardId)
            ->whereBetween('t.transaction_date', [$startDate->toDateString(), $endDate->toDateString()])
            ->orderBy('t.transaction_date', 'desc')
            ->select('t.description', 't.amount', 't.transaction_date', 'c.name as category')
            ->get();

        return [
            'period' => [
                'start' => $startDate->toDateString(),
                'end'   => $endDate->toDateString(),
            ],
            'total'        => $transactions->sum('amount'),
            'transactions' => $transactions,
        ];
    }

    public function incomeVsExpenses(int $userId, string $startDate, string $endDate): Collection
    {
        return DB::table('transactions as t')
            ->leftJoin('credit_cards as cc', 't.credit_card_id', '=', 'cc.id')
            ->where('t.user_id', $userId)
            ->whereBetween('t.transaction_date', [$startDate, $endDate])
            ->groupBy('mes')
            ->orderBy('mes')
            ->select(
                DB::raw("
                    CASE
                        WHEN t.credit_card_id IS NOT NULL
                             AND EXTRACT(DAY FROM t.transaction_date)::int > cc.closing_day
                        THEN TO_CHAR(t.transaction_date + INTERVAL '1 month', 'YYYY-MM')
                        ELSE TO_CHAR(t.transaction_date, 'YYYY-MM')
                    END AS mes
                "),
                DB::raw("SUM(CASE WHEN t.type = 'income' THEN t.amount ELSE 0 END) AS receitas"),
                DB::raw("SUM(CASE WHEN t.type = 'expense' THEN t.amount ELSE 0 END) AS despesas")
            )
            ->get();
    }

    public function patrimonyEvolution(int $userId): Collection
    {
        $initialBalance = (float) DB::table('accounts')
            ->where('user_id', $userId)
            ->whereNull('deleted_at')
            ->sum('initial_balance');

        // Transferências entre as próprias contas do usuário não entram aqui: elas somam
        // e subtraem o mesmo valor dentro do total, cancelando-se (mudam saldo por conta,
        // não o patrimônio agregado). Pagamentos de fatura, porém, são saída real de caixa
        // que nunca foi descontada antes (a compra no cartão não afeta o saldo), então
        // precisam entrar como dedução — senão o patrimônio fica inflado após cada pagamento.
        $monthlyFlows = DB::table('transactions')
            ->where('user_id', $userId)
            ->whereNotNull('account_id')
            ->groupBy('mes')
            ->select(
                DB::raw("TO_CHAR(transaction_date, 'YYYY-MM') AS mes"),
                DB::raw("SUM(CASE WHEN type = 'income' THEN amount ELSE -amount END) AS net_flow")
            )
            ->get()
            ->keyBy('mes')
            ->map(fn ($row) => (float) $row->net_flow)
            ->all();

        $invoicePayments = DB::table('card_invoice_payments')
            ->where('user_id', $userId)
            ->groupBy('mes')
            ->select(
                DB::raw("TO_CHAR(paid_at, 'YYYY-MM') AS mes"),
                DB::raw('SUM(amount) AS total')
            )
            ->get();

        foreach ($invoicePayments as $row) {
            $monthlyFlows[$row->mes] = ($monthlyFlows[$row->mes] ?? 0) - (float) $row->total;
        }

        ksort($monthlyFlows);

        $cumulative = $initialBalance;

        return collect($monthlyFlows)->map(function ($netFlow, $mes) use (&$cumulative) {
            $cumulative += $netFlow;
            return (object) [
                'mes'   => $mes,
                'saldo' => round($cumulative, 2),
            ];
        })->values();
    }

    public function categoryComparison(int $userId, string $month1, string $month2): Collection
    {
        $buildQuery = function (string $month) use ($userId): \Illuminate\Support\Collection {
            return DB::table('transactions as t')
                ->join('categories as c', 't.category_id', '=', 'c.id')
                ->where('t.user_id', $userId)
                ->where('t.type', 'expense')
                ->whereBetween('t.transaction_date', [
                    $month . '-01',
                    Carbon::createFromFormat('Y-m', $month)->endOfMonth()->toDateString(),
                ])
                ->groupBy('c.id', 'c.name', 'c.color')
                ->select('c.id', 'c.name', 'c.color', DB::raw('SUM(t.amount) AS total'))
                ->get()
                ->keyBy('id');
        };

        $q1 = $buildQuery($month1);
        $q2 = $buildQuery($month2);

        $allIds = $q1->keys()->merge($q2->keys())->unique();

        return $allIds->map(function ($id) use ($q1, $q2) {
            $cat = $q1->get($id) ?? $q2->get($id);
            return (object) [
                'name'   => $cat->name,
                'color'  => $cat->color,
                'total1' => (float) ($q1->get($id)?->total ?? 0),
                'total2' => (float) ($q2->get($id)?->total ?? 0),
            ];
        })
        ->sortByDesc(fn ($item) => $item->total1 + $item->total2)
        ->values();
    }

    public function upcomingInvoices(int $userId): Collection
    {
        $cards    = CreditCard::where('user_id', $userId)->get();
        $today    = Carbon::today();
        $upcoming = collect();

        foreach ($cards as $card) {
            $payments = DB::table('card_invoice_payments')
                ->where('user_id', $userId)
                ->where('credit_card_id', $card->id)
                ->get()
                ->keyBy('invoice_month');

            // Overdue invoices older than the 15-day window only count as forgotten
            // when they come after the card's latest paid invoice — older unpaid
            // months are treated as history that was never tracked here.
            $lastPaidMonth = $payments->keys()->max();

            // Check due dates from OVERDUE_LOOKBACK_MONTHS ago up to next month, so
            // forgotten past-due invoices keep showing until they are paid.
            $firstMonth = Carbon::createFromDate($today->year, $today->month, 1)
                ->subMonthsNoOverflow(self::OVERDUE_LOOKBACK_MONTHS);
            $candidates = [];
            for ($i = 0; $i <= self::OVERDUE_LOOKBACK_MONTHS + 1; $i++) {
                $candidates[] = $firstMonth->copy()->addMonthsNoOverflow($i);
            }

            foreach ($candidates as $monthStart) {
                $dueDay  = min($card->due_day, $monthStart->daysInMonth);
                $dueDate = Carbon::createFromDate($monthStart->year, $monthStart->month, $dueDay);

                $daysUntilDue = (int) $today->diffInDays($dueDate, false);

                // Window: up to 20 days in the future, up to 15 days in the past
                // (older overdue invoices are handled below)
                if ($daysUntilDue > 20) {
                    continue;
                }

                // The billing cycle that's being paid:
                // closing_day < due_day → closes and is due in same calendar month
                // closing_day >= due_day → closes in previous month, due this month
                $invoiceMonth = ($card->closing_day < $card->due_day)
                    ? $dueDate->format('Y-m')
                    : Carbon::createFromDate($dueDate->year, $dueDate->month, 1)
                        ->subMonthNoOverflow()
                        ->format('Y-m');

                $payment = $payments->get($invoiceMonth);

                $isForgottenOverdue = $payment === null
                    && $lastPaidMonth !== null
                    && $invoiceMonth > $lastPaidMonth;

                if ($daysUntilDue < -15 && !$isForgottenOverdue) {
                    continue;
                }

                $total = DB::table('transactions as t')
                    ->join('credit_cards as cc', 't.credit_card_id', '=', 'cc.id')
                    ->where('t.credit_card_id', $card->id)
                    ->where('t.user_id', $userId)
                    ->where('t.type', 'expense')
                    ->whereRaw(
                        "CASE
                            WHEN EXTRACT(DAY FROM t.transaction_date)::int <= cc.closing_day
                            THEN TO_CHAR(t.transaction_date, 'YYYY-MM')
                            ELSE TO_CHAR(t.transaction_date + INTERVAL '1 month', 'YYYY-MM')
                        END = ?",
                        [$invoiceMonth]
                    )
                    ->sum('t.amount');

                // A forgotten overdue invoice with nothing on it has nothing to pay
                if ($daysUntilDue < -15 && (float) $total <= 0) {
                    continue;
                }

                $upcoming->push((object) [
                    'id'             => $card->id,
                    'name'           => $card->name,
                    'due_date'       => $dueDate->toDateString(),
                    'days_until_due' => $daysUntilDue,
                    'invoice_month'  => $invoiceMonth,
                    'invoice_total'  => round((float) $total, 2),
                    'paid'           => $payment !== null,
                    'payment_id'     => $payment?->id,
                ]);
            }
        }

        return $upcoming->sortBy('due_date')->values();
    }
}
