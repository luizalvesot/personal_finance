<?php

namespace Database\Factories;

use App\Models\Bank;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

class CreditCardFactory extends Factory
{
    public function definition(): array
    {
        return [
            'user_id'     => User::factory(),
            'bank_id'     => Bank::factory(),
            'name'        => fake()->words(2, true),
            'limit'       => fake()->randomFloat(2, 500, 20000),
            'closing_day' => fake()->numberBetween(1, 28),
            'due_day'     => fake()->numberBetween(1, 28),
        ];
    }
}
