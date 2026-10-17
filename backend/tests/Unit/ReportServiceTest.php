<?php

namespace Tests\Unit;

use App\Models\Account;
use App\Models\Bank;
use App\Models\CardInvoicePayment;
use App\Models\Category;
use App\Models\CreditCard;
use App\Models\Transaction;
use App\Models\User;
use App\Services\ReportService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ReportServiceTest extends TestCase
{
    use RefreshDatabase;

    private ReportService $service;
    private User $user;
    private Bank $bank;
    private Account $account;
    private Category $expenseCategory;
    private Category $incomeCategory;

    protected function setUp(): void
    {
        parent::setUp();
        $this->service         = new ReportService();
        $this->bank            = Bank::factory()->create();
        $this->user            = User::factory()->create();
        $this->account         = Account::factory()->create(['user_id' => $this->user->id, 'bank_id' => $this->bank->id, 'initial_balance' => 2000]);
        $this->expenseCategory = Category::factory()->expense()->create(['user_id' => $this->user->id]);
        $this->incomeCategory  = Category::factory()->income()->create(['user_id' => $this->user->id]);
    }

    public function test_expenses_by_category_sums_correctly(): void
    {
        Transaction::factory()->count(3)->create([
            'user_id'          => $this->user->id,
            'category_id'      => $this->expenseCategory->id,
            'account_id'       => $this->account->id,
            'type'             => 'expense',
            'amount'           => 100.00,
            'transaction_date' => '2026-06-15',
        ]);

        $result = $this->service->expensesByCategory($this->user->id, '2026-06-01', '2026-06-30');

        $this->assertCount(1, $result);
        $this->assertEquals('300.00', $result->first()->total);
    }

    public function test_expenses_by_category_ignores_income(): void
    {
        Transaction::factory()->create([
            'user_id'          => $this->user->id,
            'category_id'      => $this->incomeCategory->id,
            'account_id'       => $this->account->id,
            'type'             => 'income',
            'amount'           => 5000.00,
            'transaction_date' => '2026-06-01',
        ]);

        $result = $this->service->expensesByCategory($this->user->id, '2026-06-01', '2026-06-30');

        $this->assertCount(0, $result);
    }

    public function test_balance_by_account_calculates_net(): void
    {
        Transaction::factory()->create([
            'user_id'          => $this->user->id,
            'category_id'      => $this->incomeCategory->id,
            'account_id'       => $this->account->id,
            'type'             => 'income',
            'amount'           => 1000.00,
            'transaction_date' => '2026-06-01',
        ]);
        Transaction::factory()->create([
            'user_id'          => $this->user->id,
            'category_id'      => $this->expenseCategory->id,
            'account_id'       => $this->account->id,
            'type'             => 'expense',
            'amount'           => 500.00,
            'transaction_date' => '2026-06-02',
        ]);

        $result = $this->service->balanceByAccount($this->user->id);

        // 2000 (initial) + 1000 (income) - 500 (expense) = 2500
        $this->assertEquals('2500.00', $result->first()->current_balance);
    }

    public function test_income_vs_expenses_groups_by_month(): void
    {
        Transaction::factory()->create([
            'user_id'          => $this->user->id,
            'category_id'      => $this->incomeCategory->id,
            'account_id'       => $this->account->id,
            'type'             => 'income',
            'amount'           => 4000.00,
            'transaction_date' => '2026-05-01',
        ]);
        Transaction::factory()->create([
            'user_id'          => $this->user->id,
            'category_id'      => $this->expenseCategory->id,
            'account_id'       => $this->account->id,
            'type'             => 'expense',
            'amount'           => 1200.00,
            'transaction_date' => '2026-06-01',
        ]);

        $result = $this->service->incomeVsExpenses($this->user->id, '2026-05-01', '2026-06-30');

        $this->assertCount(2, $result);
        $this->assertEquals('2026-05', $result->first()->mes);
        $this->assertEquals('4000.00', $result->first()->receitas);
        $this->assertEquals('2026-06', $result->last()->mes);
        $this->assertEquals('1200.00', $result->last()->despesas);
    }

    public function test_card_invoice_calculates_period(): void
    {
        $card = CreditCard::factory()->create([
            'user_id'     => $this->user->id,
            'bank_id'     => $this->bank->id,
            'closing_day' => 10,
        ]);

        Transaction::factory()->create([
            'user_id'          => $this->user->id,
            'category_id'      => $this->expenseCategory->id,
            'account_id'       => null,
            'credit_card_id'   => $card->id,
            'type'             => 'expense',
            'amount'           => 250.00,
            'transaction_date' => '2026-06-05',
        ]);

        $result = $this->service->cardInvoice($this->user->id, $card->id, '2026-06');

        // closing_day=10, month=2026-06 → period: 2026-05-11 to 2026-06-10
        $this->assertEquals('2026-05-11', $result['period']['start']);
        $this->assertEquals('2026-06-10', $result['period']['end']);
        $this->assertEquals(250.00, $result['total']);
        $this->assertCount(1, $result['transactions']);
    }

    public function test_reports_do_not_leak_other_users_data(): void
    {
        $other        = User::factory()->create();
        $otherBank    = Bank::factory()->create();
        $otherAccount = Account::factory()->create(['user_id' => $other->id, 'bank_id' => $otherBank->id]);
        $otherCat     = Category::factory()->expense()->create(['user_id' => $other->id]);

        Transaction::factory()->create([
            'user_id'          => $other->id,
            'category_id'      => $otherCat->id,
            'account_id'       => $otherAccount->id,
            'type'             => 'expense',
            'amount'           => 9999.00,
            'transaction_date' => '2026-06-01',
        ]);

        $result = $this->service->expensesByCategory($this->user->id, '2026-06-01', '2026-06-30');

        $this->assertCount(0, $result);
    }

    private function cardWithInvoiceHistory(): CreditCard
    {
        // Fecha dia 16, vence dia 24: fatura 2026-08 vence 24/08, 2026-09 vence 24/09
        $card = CreditCard::factory()->create([
            'user_id' => $this->user->id, 'bank_id' => $this->bank->id,
            'closing_day' => 16, 'due_day' => 24,
        ]);

        foreach (['2026-07-10', '2026-08-10', '2026-09-10'] as $date) {
            Transaction::factory()->create([
                'user_id'          => $this->user->id,
                'category_id'      => $this->expenseCategory->id,
                'account_id'       => null,
                'credit_card_id'   => $card->id,
                'type'             => 'expense',
                'amount'           => 300.00,
                'transaction_date' => $date,
            ]);
        }

        return $card;
    }

    private function payInvoice(CreditCard $card, string $month, string $paidAt): void
    {
        CardInvoicePayment::create([
            'user_id'        => $this->user->id,
            'credit_card_id' => $card->id,
            'account_id'     => $this->account->id,
            'invoice_month'  => $month,
            'amount'         => 300.00,
            'paid_at'        => $paidAt,
        ]);
    }

    public function test_upcoming_invoices_keeps_forgotten_overdue_invoice_until_paid(): void
    {
        $this->travelTo('2026-10-16');
        $card = $this->cardWithInvoiceHistory();
        $this->payInvoice($card, '2026-07', '2026-07-24');
        $this->payInvoice($card, '2026-08', '2026-08-24');

        $result = $this->service->upcomingInvoices($this->user->id);
        $september = $result->firstWhere('invoice_month', '2026-09');

        $this->assertNotNull($september);
        $this->assertFalse($september->paid);
        $this->assertSame(-22, $september->days_until_due);
        $this->assertEquals(300.00, $september->invoice_total);
        // Já pagas e fora da janela de 15 dias continuam sumindo
        $this->assertNull($result->firstWhere('invoice_month', '2026-08'));

        $this->payInvoice($card, '2026-09', '2026-09-24');

        $result = $this->service->upcomingInvoices($this->user->id);
        $this->assertNull($result->firstWhere('invoice_month', '2026-09'));
    }

    public function test_upcoming_invoices_ignores_unpaid_invoices_older_than_last_payment(): void
    {
        $this->travelTo('2026-10-16');
        $card = $this->cardWithInvoiceHistory();
        // 2026-07 nunca foi marcada, mas 2026-08 sim: 2026-07 é histórico, não esquecimento
        $this->payInvoice($card, '2026-08', '2026-08-24');

        $result = $this->service->upcomingInvoices($this->user->id);

        $this->assertNull($result->firstWhere('invoice_month', '2026-07'));
        $this->assertNotNull($result->firstWhere('invoice_month', '2026-09'));
    }

    public function test_upcoming_invoices_without_any_payment_keeps_15_day_window(): void
    {
        $this->travelTo('2026-10-16');
        $this->cardWithInvoiceHistory();

        $months = $this->service->upcomingInvoices($this->user->id)->pluck('invoice_month')->all();

        $this->assertSame(['2026-10'], $months);
    }
}
