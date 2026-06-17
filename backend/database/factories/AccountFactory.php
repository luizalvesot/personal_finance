<?php

namespace Database\Factories;

use App\Models\Bank;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

class AccountFactory extends Factory
{
    public function definition(): array
    {
        return [
            'user_id'         => User::factory(),
            'bank_id'         => Bank::factory(),
            'name'            => fake()->words(2, true),
            'type'            => fake()->randomElement(['checking', 'savings', 'cash', 'investment']),
            'initial_balance' => fake()->randomFloat(2, 0, 10000),
        ];
    }
}
