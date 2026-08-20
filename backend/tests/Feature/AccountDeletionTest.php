<?php

namespace Tests\Feature;

use App\Models\Account;
use App\Models\User;
use Illuminate\Foundation\Http\Middleware\ValidateCsrfToken;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

class AccountDeletionTest extends TestCase
{
    use RefreshDatabase;

    public function test_request_deletion_requires_correct_password(): void
    {
        Notification::fake();
        $user = User::factory()->create(['password' => bcrypt('correct-password')]);

        $this->actingAs($user)
            ->withoutMiddleware(ValidateCsrfToken::class)
            ->postJson('/api/user/request-deletion', ['current_password' => 'wrong'])
            ->assertStatus(422);

        $this->assertNull($user->fresh()->deletion_requested_at);
    }

    public function test_request_deletion_schedules_account_for_deletion(): void
    {
        Notification::fake();
        $user = User::factory()->create(['password' => bcrypt('correct-password')]);

        $response = $this->actingAs($user)
            ->withoutMiddleware(ValidateCsrfToken::class)
            ->postJson('/api/user/request-deletion', ['current_password' => 'correct-password']);

        $response->assertStatus(200)->assertJsonStructure(['deletion_requested_at', 'deletion_scheduled_for']);
        $this->assertNotNull($user->fresh()->deletion_requested_at);
    }

    public function test_cannot_request_deletion_twice(): void
    {
        Notification::fake();
        $user = User::factory()->create([
            'password'               => bcrypt('correct-password'),
            'deletion_requested_at'  => now(),
        ]);

        $this->actingAs($user)
            ->withoutMiddleware(ValidateCsrfToken::class)
            ->postJson('/api/user/request-deletion', ['current_password' => 'correct-password'])
            ->assertStatus(422);
    }

    public function test_can_cancel_pending_deletion(): void
    {
        $user = User::factory()->create(['deletion_requested_at' => now()]);

        $this->actingAs($user)
            ->withoutMiddleware(ValidateCsrfToken::class)
            ->postJson('/api/user/cancel-deletion')
            ->assertStatus(200);

        $this->assertNull($user->fresh()->deletion_requested_at);
    }

    public function test_cancel_deletion_fails_when_nothing_scheduled(): void
    {
        $user = User::factory()->create(['deletion_requested_at' => null]);

        $this->actingAs($user)
            ->withoutMiddleware(ValidateCsrfToken::class)
            ->postJson('/api/user/cancel-deletion')
            ->assertStatus(422);
    }

    public function test_data_export_only_contains_own_data(): void
    {
        $user      = User::factory()->create();
        $otherUser = User::factory()->create();
        Account::factory()->for($user)->create(['name' => 'Minha conta']);
        Account::factory()->for($otherUser)->create(['name' => 'Conta de outro usuário']);

        $response = $this->actingAs($user)->get('/api/user/data-export');

        $response->assertStatus(200);
        $content = $response->streamedContent();
        $this->assertStringContainsString('Minha conta', $content);
        $this->assertStringNotContainsString('Conta de outro usuário', $content);
        $this->assertStringNotContainsString($user->password, $content);
    }

    public function test_purge_command_deletes_only_accounts_past_grace_period(): void
    {
        $expired = User::factory()->create(['deletion_requested_at' => now()->subDays(10)]);
        $withinGrace = User::factory()->create(['deletion_requested_at' => now()->subDays(2)]);
        $notRequested = User::factory()->create();

        Artisan::call('app:purge-deleted-accounts');

        $this->assertDatabaseMissing('users', ['id' => $expired->id]);
        $this->assertDatabaseHas('users', ['id' => $withinGrace->id]);
        $this->assertDatabaseHas('users', ['id' => $notRequested->id]);
    }
}
