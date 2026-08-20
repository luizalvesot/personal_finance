<?php

namespace Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;

class BankFactory extends Factory
{
    public function definition(): array
    {
        return [
            'name' => fake()->company(),
            // 4 dígitos: nunca colide com os códigos reais de 3 dígitos do BankSeeder.
            'code' => fake()->unique()->numerify('####'),
        ];
    }
}
