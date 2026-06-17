<?php

namespace Tests\Feature;

use App\Models\Account;
use App\Models\Bank;
use App\Models\Category;
use App\Models\CreditCard;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ReportTest extends TestCase
{
    use RefreshDatabase;

    private User $user;
    private Bank $bank;
    private Account $account;
    private Category $expenseCategory;
    private Category $incomeCategory;

    protected function setUp(): void
    {
        parent::setUp();
        $this->bank            = Bank::factory()->create();
        $this->user            = User::factory()->create();
        $this->account         = Account::factory()->create(['user_id' => $this->user->id, 'bank_id' => $this->bank->id, 'initial_balance' => 1000]);
        $this->expenseCategory = Category::factory()->expense()->create(['user_id' => $this->user->id]);
        $this->incomeCategory  = Category::factory()->income()->create(['user_id' => $this->user->id]);
    }

    public function test_expenses_by_category_requires_dates(): void
    {
        $this->actingAs($this->user)
            ->getJson('/api/reports/expenses-by-category')
            ->assertStatus(422)
            ->assertJsonValidationErrors(['start_date', 'end_date']);
    }

    public function test_expenses_by_category_returns_grouped_data(): void
    {
        Transaction::factory()->count(2)->create([
            'user_id'          => $this->user->id,
            'category_id'      => $this->expenseCategory->id,
            'account_id'       => $this->account->id,
            'type'             => 'expense',
            'amount'           => 100.00,
            'transaction_date' => '2026-06-01',
        ]);

        $response = $this->actingAs($this->user)
            ->getJson('/api/reports/expenses-by-category?start_date=2026-06-01&end_date=2026-06-30')
            ->assertStatus(200);

        $this->assertEquals(1, count($response->json('data')));
        $this->assertEquals('200.00', $response->json('data.0.total'));
    }

    public function test_balance_by_account_calculates_correctly(): void
    {
        Transaction::factory()->create([
            'user_id'          => $this->user->id,
            'category_id'      => $this->incomeCategory->id,
            'account_id'       => $this->account->id,
            'type'             => 'income',
            'amount'           => 500.00,
            'transaction_date' => '2026-06-01',
        ]);
        Transaction::factory()->create([
            'user_id'          => $this->user->id,
            'category_id'      => $this->expenseCategory->id,
            'account_id'       => $this->account->id,
            'type'             => 'expense',
            'amount'           => 200.00,
            'transaction_date' => '2026-06-02',
        ]);

        $response = $this->actingAs($this->user)
            ->getJson('/api/reports/balance-by-account')
            ->assertStatus(200);

        // saldo = initial_balance(1000) + income(500) - expense(200) = 1300
        $this->assertEquals('1300.00', $response->json('data.0.current_balance'));
    }

    public function test_income_vs_expenses_returns_monthly_summary(): void
    {
        Transaction::factory()->create([
            'user_id'          => $this->user->id,
            'category_id'      => $this->incomeCategory->id,
            'account_id'       => $this->account->id,
            'type'             => 'income',
            'amount'           => 3000.00,
            'transaction_date' => '2026-06-10',
        ]);
        Transaction::factory()->create([
            'user_id'          => $this->user->id,
            'category_id'      => $this->expenseCategory->id,
            'account_id'       => $this->account->id,
            'type'             => 'expense',
            'amount'           => 800.00,
            'transaction_date' => '2026-06-15',
        ]);

        $response = $this->actingAs($this->user)
            ->getJson('/api/reports/income-vs-expenses?start_date=2026-06-01&end_date=2026-06-30')
            ->assertStatus(200);

        $this->assertEquals('2026-06', $response->json('data.0.mes'));
        $this->assertEquals('3000.00', $response->json('data.0.receitas'));
        $this->assertEquals('800.00', $response->json('data.0.despesas'));
    }

    public function test_card_invoice_requires_parameters(): void
    {
        $this->actingAs($this->user)
            ->getJson('/api/reports/card-invoice')
            ->assertStatus(422)
            ->assertJsonValidationErrors(['credit_card_id', 'month']);
    }

    public function test_card_invoice_returns_period_and_transactions(): void
    {
        $card = CreditCard::factory()->create([
            'user_id'     => $this->user->id,
            'bank_id'     => $this->bank->id,
            'closing_day' => 5,
        ]);

        Transaction::factory()->create([
            'user_id'          => $this->user->id,
            'category_id'      => $this->expenseCategory->id,
            'account_id'       => null,
            'credit_card_id'   => $card->id,
            'type'             => 'expense',
            'amount'           => 350.00,
            'transaction_date' => '2026-06-01',
        ]);

        $response = $this->actingAs($this->user)
            ->getJson("/api/reports/card-invoice?credit_card_id={$card->id}&month=2026-06")
            ->assertStatus(200)
            ->assertJsonStructure(['data' => ['period' => ['start', 'end'], 'total', 'transactions']]);

        $this->assertEquals('2026-05-06', $response->json('data.period.start'));
        $this->assertEquals('2026-06-05', $response->json('data.period.end'));
        $this->assertEquals(350.00, $response->json('data.total'));
    }

    public function test_reports_only_show_own_data(): void
    {
        $otherUser = User::factory()->create();
        $otherBank = Bank::factory()->create();
        $otherAccount  = Account::factory()->create(['user_id' => $otherUser->id, 'bank_id' => $otherBank->id]);
        $otherCategory = Category::factory()->expense()->create(['user_id' => $otherUser->id]);

        Transaction::factory()->create([
            'user_id'          => $otherUser->id,
            'category_id'      => $otherCategory->id,
            'account_id'       => $otherAccount->id,
            'type'             => 'expense',
            'amount'           => 9999.00,
            'transaction_date' => '2026-06-01',
        ]);

        $response = $this->actingAs($this->user)
            ->getJson('/api/reports/expenses-by-category?start_date=2026-06-01&end_date=2026-06-30')
            ->assertStatus(200);

        $this->assertCount(0, $response->json('data'));
    }
}
