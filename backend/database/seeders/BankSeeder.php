<?php

namespace Database\Seeders;

use App\Models\Bank;
use Illuminate\Database\Seeder;

class BankSeeder extends Seeder
{
    public function run(): void
    {
        $banks = [
            ['code' => '001', 'name' => 'Banco do Brasil'],
            ['code' => '033', 'name' => 'Santander'],
            ['code' => '041', 'name' => 'Banrisul'],
            ['code' => '077', 'name' => 'Banco Inter'],
            ['code' => '104', 'name' => 'Caixa Econômica Federal'],
            ['code' => '197', 'name' => 'Stone'],
            ['code' => '208', 'name' => 'BTG Pactual'],
            ['code' => '212', 'name' => 'Banco Original'],
            ['code' => '237', 'name' => 'Bradesco'],
            ['code' => '260', 'name' => 'Nubank'],
            ['code' => '290', 'name' => 'PagBank'],
            ['code' => '336', 'name' => 'C6 Bank'],
            ['code' => '341', 'name' => 'Itaú'],
            ['code' => '380', 'name' => 'PicPay'],
            ['code' => '422', 'name' => 'Banco Safra'],
            ['code' => '623', 'name' => 'Banco Pan'],
            ['code' => '655', 'name' => 'Banco Neon'],
            ['code' => '748', 'name' => 'Sicredi'],
            ['code' => '756', 'name' => 'Sicoob'],
            ['code' => '999', 'name' => 'Outro'],
        ];

        foreach ($banks as $bank) {
            Bank::firstOrCreate(['code' => $bank['code']], $bank);
        }
    }
}
