<?php

namespace Database\Factories;

use App\Models\Account;
use App\Models\Category;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

class TransactionFactory extends Factory
{
    public function definition(): array
    {
        return [
            'user_id'          => User::factory(),
            'category_id'      => Category::factory()->expense(),
            'account_id'       => Account::factory(),
            'credit_card_id'   => null,
            'type'             => 'expense',
            'amount'           => fake()->randomFloat(2, 1, 5000),
            'description'      => fake()->sentence(4),
            'transaction_date' => fake()->dateTimeBetween('-6 months', 'now')->format('Y-m-d'),
        ];
    }

    public function income(): static
    {
        return $this->state(fn (array $attributes) => [
            'type'        => 'income',
            'category_id' => Category::factory()->income()->create(['user_id' => $attributes['user_id']]),
        ]);
    }

    public function forCreditCard(): static
    {
        return $this->state(fn (array $attributes) => [
            'account_id'     => null,
            'credit_card_id' => \App\Models\CreditCard::factory()->create(['user_id' => $attributes['user_id']]),
        ]);
    }
}
