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

class TransactionTest extends TestCase
{
    use RefreshDatabase;

    private User $user;
    private Account $account;
    private Category $expenseCategory;
    private Category $incomeCategory;

    protected function setUp(): void
    {
        parent::setUp();
        $bank = Bank::factory()->create();
        $this->user            = User::factory()->create();
        $this->account         = Account::factory()->create(['user_id' => $this->user->id, 'bank_id' => $bank->id]);
        $this->expenseCategory = Category::factory()->expense()->create(['user_id' => $this->user->id]);
        $this->incomeCategory  = Category::factory()->income()->create(['user_id' => $this->user->id]);
    }

    public function test_can_create_expense_transaction(): void
    {
        $this->actingAs($this->user)
            ->postJson('/api/transactions', [
                'category_id'      => $this->expenseCategory->id,
                'account_id'       => $this->account->id,
                'type'             => 'expense',
                'amount'           => 150.00,
                'description'      => 'Supermercado',
                'transaction_date' => '2026-06-01',
            ])
            ->assertStatus(201)
            ->assertJsonPath('data.type', 'expense')
            ->assertJsonPath('data.amount', '150.00');
    }

    public function test_can_create_income_transaction(): void
    {
        $this->actingAs($this->user)
            ->postJson('/api/transactions', [
                'category_id'      => $this->incomeCategory->id,
                'account_id'       => $this->account->id,
                'type'             => 'income',
                'amount'           => 5000.00,
                'description'      => 'Salário',
                'transaction_date' => '2026-06-05',
            ])
            ->assertStatus(201)
            ->assertJsonPath('data.type', 'income');
    }

    public function test_cannot_use_expense_category_for_income(): void
    {
        $this->actingAs($this->user)
            ->postJson('/api/transactions', [
                'category_id'      => $this->expenseCategory->id,
                'account_id'       => $this->account->id,
                'type'             => 'income',
                'amount'           => 100.00,
                'description'      => 'Inválido',
                'transaction_date' => '2026-06-01',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['category_id']);
    }

    public function test_requires_account_or_credit_card_not_both(): void
    {
        $card = CreditCard::factory()->create(['user_id' => $this->user->id, 'bank_id' => $this->account->bank_id]);

        $this->actingAs($this->user)
            ->postJson('/api/transactions', [
                'category_id'      => $this->expenseCategory->id,
                'account_id'       => $this->account->id,
                'credit_card_id'   => $card->id,
                'type'             => 'expense',
                'amount'           => 100.00,
                'description'      => 'Duplicado',
                'transaction_date' => '2026-06-01',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['account_id']);
    }

    public function test_requires_at_least_account_or_credit_card(): void
    {
        $this->actingAs($this->user)
            ->postJson('/api/transactions', [
                'category_id'      => $this->expenseCategory->id,
                'type'             => 'expense',
                'amount'           => 100.00,
                'description'      => 'Sem conta',
                'transaction_date' => '2026-06-01',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['account_id']);
    }

    public function test_cannot_use_another_users_account(): void
    {
        $otherAccount = Account::factory()->create(['bank_id' => $this->account->bank_id]);

        $this->actingAs($this->user)
            ->postJson('/api/transactions', [
                'category_id'      => $this->expenseCategory->id,
                'account_id'       => $otherAccount->id,
                'type'             => 'expense',
                'amount'           => 100.00,
                'description'      => 'Inválido',
                'transaction_date' => '2026-06-01',
            ])
            ->assertStatus(422);
    }

    public function test_cannot_view_another_users_transaction(): void
    {
        $other = Transaction::factory()->create();

        $this->actingAs($this->user)
            ->getJson("/api/transactions/{$other->id}")
            ->assertStatus(403);
    }

    public function test_can_filter_transactions_by_type(): void
    {
        Transaction::factory()->create([
            'user_id'     => $this->user->id,
            'category_id' => $this->expenseCategory->id,
            'account_id'  => $this->account->id,
            'type'        => 'expense',
        ]);
        Transaction::factory()->create([
            'user_id'     => $this->user->id,
            'category_id' => $this->incomeCategory->id,
            'account_id'  => $this->account->id,
            'type'        => 'income',
        ]);

        $this->actingAs($this->user)
            ->getJson('/api/transactions?type=expense')
            ->assertStatus(200)
            ->assertJsonCount(1, 'data');
    }

    public function test_can_delete_own_transaction(): void
    {
        $transaction = Transaction::factory()->create([
            'user_id'     => $this->user->id,
            'category_id' => $this->expenseCategory->id,
            'account_id'  => $this->account->id,
        ]);

        $this->actingAs($this->user)
            ->deleteJson("/api/transactions/{$transaction->id}")
            ->assertStatus(204);

        $this->assertDatabaseMissing('transactions', ['id' => $transaction->id]);
    }
}
