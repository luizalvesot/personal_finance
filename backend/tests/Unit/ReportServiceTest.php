<?php

namespace Tests\Unit;

use App\Models\Account;
use App\Models\Bank;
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
}
