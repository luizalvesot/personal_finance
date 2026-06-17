<?php

namespace Tests\Unit;

use App\Models\Account;
use App\Models\Bank;
use App\Models\Category;
use App\Models\Transaction;
use App\Models\User;
use App\Services\TransactionService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TransactionServiceTest extends TestCase
{
    use RefreshDatabase;

    private TransactionService $service;
    private User $user;
    private Account $account;
    private Category $expenseCategory;

    protected function setUp(): void
    {
        parent::setUp();
        $this->service = new TransactionService();
        $bank = Bank::factory()->create();
        $this->user            = User::factory()->create();
        $this->account         = Account::factory()->create(['user_id' => $this->user->id, 'bank_id' => $bank->id]);
        $this->expenseCategory = Category::factory()->expense()->create(['user_id' => $this->user->id]);
    }

    public function test_create_persists_transaction(): void
    {
        $transaction = $this->service->create($this->user, [
            'category_id'      => $this->expenseCategory->id,
            'account_id'       => $this->account->id,
            'credit_card_id'   => null,
            'type'             => 'expense',
            'amount'           => 100.00,
            'description'      => 'Teste',
            'transaction_date' => '2026-06-01',
        ]);

        $this->assertInstanceOf(Transaction::class, $transaction);
        $this->assertDatabaseHas('transactions', ['id' => $transaction->id, 'amount' => 100.00]);
    }

    public function test_update_changes_transaction_fields(): void
    {
        $transaction = Transaction::factory()->create([
            'user_id'     => $this->user->id,
            'category_id' => $this->expenseCategory->id,
            'account_id'  => $this->account->id,
            'type'        => 'expense',
            'amount'      => 50.00,
        ]);

        $updated = $this->service->update($transaction, ['amount' => 75.00, 'description' => 'Atualizado']);

        $this->assertEquals('75.00', $updated->amount);
        $this->assertEquals('Atualizado', $updated->description);
    }

    public function test_transaction_belongs_to_user(): void
    {
        $transaction = $this->service->create($this->user, [
            'category_id'      => $this->expenseCategory->id,
            'account_id'       => $this->account->id,
            'credit_card_id'   => null,
            'type'             => 'expense',
            'amount'           => 200.00,
            'description'      => 'Minha transação',
            'transaction_date' => '2026-06-01',
        ]);

        $this->assertEquals($this->user->id, $transaction->user_id);
    }
}
