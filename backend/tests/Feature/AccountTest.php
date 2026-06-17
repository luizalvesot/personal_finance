<?php

namespace Tests\Feature;

use App\Models\Account;
use App\Models\Bank;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AccountTest extends TestCase
{
    use RefreshDatabase;

    private User $user;
    private Bank $bank;

    protected function setUp(): void
    {
        parent::setUp();
        $this->user = User::factory()->create();
        $this->bank = Bank::factory()->create();
    }

    public function test_can_list_own_accounts(): void
    {
        Account::factory()->count(3)->create(['user_id' => $this->user->id, 'bank_id' => $this->bank->id]);
        Account::factory()->create(['bank_id' => $this->bank->id]);

        $this->actingAs($this->user)
            ->getJson('/api/accounts')
            ->assertStatus(200)
            ->assertJsonCount(3, 'data');
    }

    public function test_can_create_account(): void
    {
        $this->actingAs($this->user)
            ->postJson('/api/accounts', [
                'bank_id'         => $this->bank->id,
                'name'            => 'Conta Corrente',
                'type'            => 'checking',
                'initial_balance' => 1500.00,
            ])
            ->assertStatus(201)
            ->assertJsonPath('data.name', 'Conta Corrente')
            ->assertJsonPath('data.bank.id', $this->bank->id);
    }

    public function test_can_show_own_account(): void
    {
        $account = Account::factory()->create(['user_id' => $this->user->id, 'bank_id' => $this->bank->id]);

        $this->actingAs($this->user)
            ->getJson("/api/accounts/{$account->id}")
            ->assertStatus(200)
            ->assertJsonPath('data.id', $account->id);
    }

    public function test_can_update_own_account(): void
    {
        $account = Account::factory()->create(['user_id' => $this->user->id, 'bank_id' => $this->bank->id]);

        $this->actingAs($this->user)
            ->putJson("/api/accounts/{$account->id}", ['name' => 'Novo Nome'])
            ->assertStatus(200)
            ->assertJsonPath('data.name', 'Novo Nome');
    }

    public function test_can_delete_own_account(): void
    {
        $account = Account::factory()->create(['user_id' => $this->user->id, 'bank_id' => $this->bank->id]);

        $this->actingAs($this->user)
            ->deleteJson("/api/accounts/{$account->id}")
            ->assertStatus(204);

        $this->assertSoftDeleted('accounts', ['id' => $account->id]);
    }

    public function test_cannot_view_another_users_account(): void
    {
        $other = Account::factory()->create(['bank_id' => $this->bank->id]);

        $this->actingAs($this->user)
            ->getJson("/api/accounts/{$other->id}")
            ->assertStatus(403);
    }

    public function test_cannot_update_another_users_account(): void
    {
        $other = Account::factory()->create(['bank_id' => $this->bank->id]);

        $this->actingAs($this->user)
            ->putJson("/api/accounts/{$other->id}", ['name' => 'Hack'])
            ->assertStatus(403);
    }

    public function test_cannot_delete_another_users_account(): void
    {
        $other = Account::factory()->create(['bank_id' => $this->bank->id]);

        $this->actingAs($this->user)
            ->deleteJson("/api/accounts/{$other->id}")
            ->assertStatus(403);
    }

    public function test_create_validates_required_fields(): void
    {
        $this->actingAs($this->user)
            ->postJson('/api/accounts', [])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['bank_id', 'name', 'type']);
    }

    public function test_create_validates_account_type(): void
    {
        $this->actingAs($this->user)
            ->postJson('/api/accounts', [
                'bank_id' => $this->bank->id,
                'name'    => 'Conta',
                'type'    => 'invalid_type',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['type']);
    }
}
