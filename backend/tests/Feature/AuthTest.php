<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Http\Middleware\ValidateCsrfToken;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AuthTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_can_register(): void
    {
        $response = $this->withoutMiddleware(ValidateCsrfToken::class)
            ->from('https://personalfinance.tec.br')->postJson('/api/auth/register', [
            'name'                  => 'Luiz',
            'email'                 => 'luiz@test.com',
            'password'              => 'password123',
            'password_confirmation' => 'password123',
        ]);

        $response->assertStatus(201)
            ->assertJsonStructure(['user' => ['id', 'name', 'email', 'preference']])
            ->assertJsonPath('user.preference.theme', 'dark');

        $this->assertDatabaseHas('users', ['email' => 'luiz@test.com']);
        $this->assertDatabaseHas('user_preferences', ['theme' => 'dark']);
    }

    public function test_register_creates_preference_automatically(): void
    {
        $this->withoutMiddleware(ValidateCsrfToken::class)
            ->from('https://personalfinance.tec.br')->postJson('/api/auth/register', [
            'name'                  => 'Luiz',
            'email'                 => 'luiz@test.com',
            'password'              => 'password123',
            'password_confirmation' => 'password123',
        ]);

        $user = User::where('email', 'luiz@test.com')->first();
        $this->assertNotNull($user->preference);
        $this->assertEquals('dark', $user->preference->theme);
    }

    public function test_register_requires_valid_fields(): void
    {
        $this->postJson('/api/auth/register', [])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['name', 'email', 'password']);
    }

    public function test_register_rejects_duplicate_email(): void
    {
        User::factory()->create(['email' => 'luiz@test.com']);

        $this->postJson('/api/auth/register', [
            'name'                  => 'Luiz 2',
            'email'                 => 'luiz@test.com',
            'password'              => 'password123',
            'password_confirmation' => 'password123',
        ])->assertStatus(422)
          ->assertJsonValidationErrors(['email']);
    }

    public function test_user_can_login(): void
    {
        $user = User::factory()->create(['password' => bcrypt('password123')]);

        $response = $this->withoutMiddleware(ValidateCsrfToken::class)
            ->from('https://personalfinance.tec.br')->postJson('/api/auth/login', [
            'email'    => $user->email,
            'password' => 'password123',
        ]);

        $response->assertStatus(200)
            ->assertJsonStructure(['user' => ['id', 'name', 'email', 'preference']]);
    }

    public function test_login_rejects_wrong_password(): void
    {
        $user = User::factory()->create(['password' => bcrypt('correct')]);

        $this->postJson('/api/auth/login', [
            'email'    => $user->email,
            'password' => 'wrong',
        ])->assertStatus(401);
    }

    public function test_user_can_logout(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->withoutMiddleware(ValidateCsrfToken::class)
            ->from('https://personalfinance.tec.br')
            ->postJson('/api/auth/logout')
            ->assertStatus(200);
    }

    public function test_me_returns_authenticated_user(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->getJson('/api/auth/me')
            ->assertStatus(200)
            ->assertJsonPath('id', $user->id)
            ->assertJsonPath('email', $user->email)
            ->assertJsonStructure(['preference']);
    }

    public function test_protected_endpoints_require_authentication(): void
    {
        $this->getJson('/api/auth/me')->assertStatus(401);
        $this->postJson('/api/auth/logout')->assertStatus(401);
        $this->getJson('/api/accounts')->assertStatus(401);
        $this->getJson('/api/banks')->assertStatus(401);
    }

    public function test_password_is_never_returned(): void
    {
        $response = $this->withoutMiddleware(ValidateCsrfToken::class)
            ->from('https://personalfinance.tec.br')->postJson('/api/auth/register', [
            'name'                  => 'Luiz',
            'email'                 => 'luiz@test.com',
            'password'              => 'password123',
            'password_confirmation' => 'password123',
        ]);

        $this->assertArrayNotHasKey('password', $response->json('user'));
    }
}
