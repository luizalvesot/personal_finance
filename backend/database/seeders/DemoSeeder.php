<?php

namespace Database\Seeders;

use App\Models\Account;
use App\Models\Bank;
use App\Models\Budget;
use App\Models\CardInvoicePayment;
use App\Models\Category;
use App\Models\CreditCard;
use App\Models\Goal;
use App\Models\RecurringTransaction;
use App\Models\Transaction;
use App\Models\Transfer;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Conta de demonstração com dados fictícios (prints do portfólio, demos).
 *
 * Uso: php artisan db:seed --class=DemoSeeder --force
 *
 * Idempotente: apaga o usuário demo (cascade) e recria tudo com datas relativas
 * a hoje — últimos 6 meses + mês corrente. Não toca em nenhum outro usuário.
 */
class DemoSeeder extends Seeder
{
    private User $user;

    /** @var array<string, Category> */
    private array $cat = [];

    public function run(): void
    {
        $this->call(BankSeeder::class);

        $email    = env('DEMO_EMAIL', 'demo@personalfinance.tec.br');
        $password = env('DEMO_PASSWORD');

        if (!$password) {
            $this->command->error('Defina DEMO_PASSWORD antes de rodar o seeder.');
            return;
        }

        mt_srand(42); // valores "aleatórios", mas iguais a cada execução

        DB::transaction(function () use ($email, $password) {
            User::where('email', $email)->first()?->delete();

            $this->user = User::create([
                'name'     => 'Ana Souza',
                'email'    => $email,
                'password' => $password,
            ]);
            $this->user->forceFill(['email_verified_at' => now()])->save();

            $this->seedData();
        });

        $this->command->info("Usuário demo criado: {$email}");
    }

    private function seedData(): void
    {
        $bank = fn (string $code) => Bank::where('code', $code)->value('id');

        $checking   = $this->account($bank('260'), 'Conta Corrente', 'checking', 3200);
        $savings    = $this->account($bank('077'), 'Poupança', 'savings', 6500);
        $investment = $this->account($bank('208'), 'Investimentos', 'investment', 15000);
        $wallet     = $this->account($bank('999'), 'Carteira', 'cash', 400);

        $nubank = $this->card($bank('260'), 'Nubank Roxinho', 6000, 3, 10);
        $inter  = $this->card($bank('077'), 'Inter Gold', 3500, 20, 27);

        foreach ([
            ['Salário', 'income', '#22C55E'],
            ['Freelance', 'income', '#14B8A6'],
            ['Rendimentos', 'income', '#84CC16'],
            ['Moradia', 'expense', '#6366F1'],
            ['Contas da casa', 'expense', '#0EA5E9'],
            ['Mercado', 'expense', '#F59E0B'],
            ['Alimentação', 'expense', '#EF4444'],
            ['Transporte', 'expense', '#8B5CF6'],
            ['Lazer', 'expense', '#EC4899'],
            ['Saúde', 'expense', '#10B981'],
            ['Compras', 'expense', '#F97316'],
            ['Educação', 'expense', '#3B82F6'],
            ['Assinaturas', 'expense', '#A855F7'],
        ] as [$name, $type, $color]) {
            $this->cat[$name] = Category::create([
                'user_id' => $this->user->id, 'name' => $name, 'type' => $type, 'color' => $color,
            ]);
        }

        $recurring = [
            'salario'  => $this->recurring('Salário', $checking, null, 'income', 7200, 5, 'Salário - Empresa XYZ'),
            'aluguel'  => $this->recurring('Moradia', $checking, null, 'expense', 2200, 10, 'Aluguel'),
            'internet' => $this->recurring('Contas da casa', $checking, null, 'expense', 119.90, 15, 'Internet fibra'),
            'netflix'  => $this->recurring('Assinaturas', null, $nubank, 'expense', 44.90, 12, 'Netflix'),
            'spotify'  => $this->recurring('Assinaturas', null, $nubank, 'expense', 21.90, 8, 'Spotify'),
            'academia' => $this->recurring('Saúde', null, $inter, 'expense', 109.90, 6, 'Academia'),
        ];

        $today = Carbon::today();

        for ($m = 6; $m >= 0; $m--) {
            $month = $today->copy()->startOfMonth()->subMonthsNoOverflow($m);

            // Recorrentes (mês corrente: só as que já venceram)
            foreach ($recurring as $r) {
                $this->tx($r->category_id, $r->account_id, $r->credit_card_id, $r->type, (float) $r->amount,
                    $r->description, $month->copy()->day($r->day_of_month), $r->id);
            }

            // Conta corrente
            $this->tx('Contas da casa', $checking, null, 'expense', $this->rand(160, 290), 'Conta de energia', $month->copy()->day(18));
            $this->tx('Contas da casa', $checking, null, 'expense', $this->rand(75, 110), 'Conta de água', $month->copy()->day(20));
            $this->tx('Rendimentos', $investment, null, 'income', $this->rand(120, 190), 'Rendimento CDB', $month->copy()->endOfMonth());

            if ($m % 2 === 0) {
                $this->tx('Freelance', $checking, null, 'income', $this->rand(1200, 2800), 'Projeto freelance - landing page', $month->copy()->day(22));
            }

            foreach ([7, 16, 26] as $day) {
                $this->tx('Mercado', $checking, null, 'expense', $this->rand(220, 480),
                    $this->pick(['Supermercado Pão de Açúcar', 'Atacadão', 'Carrefour']), $month->copy()->day($day));
            }

            $this->tx('Alimentação', $wallet, null, 'expense', $this->rand(15, 40), 'Padaria', $month->copy()->day(9));

            // Cartões
            foreach ([2, 6, 11, 14, 19, 23, 27] as $day) {
                $this->tx('Alimentação', null, $nubank, 'expense', $this->rand(35, 160),
                    $this->pick(['iFood', 'Restaurante Coco Bambu', 'Outback', 'Hamburgueria', 'Sushi Kyoto']), $month->copy()->day($day));
            }
            foreach ([4, 12, 21] as $day) {
                $this->tx('Transporte', null, $nubank, 'expense', $this->rand(18, 65), $this->pick(['Uber', '99']), $month->copy()->day($day));
            }
            $this->tx('Transporte', null, $inter, 'expense', $this->rand(220, 300), 'Posto Shell - combustível', $month->copy()->day(13));
            $this->tx('Lazer', null, $nubank, 'expense', $this->rand(60, 240),
                $this->pick(['Cinema', 'Show', 'Bar com amigos', 'Ingressos teatro']), $month->copy()->day(17));
            $this->tx('Saúde', null, $inter, 'expense', $this->rand(40, 150), 'Drogasil', $month->copy()->day(24));
            $this->tx('Compras', null, $inter, 'expense', $this->rand(80, 350),
                $this->pick(['Amazon', 'Mercado Livre', 'Renner', 'Magazine Luiza']), $month->copy()->day(10));
            $this->tx('Educação', null, $nubank, 'expense', 59.90, 'Curso Alura', $month->copy()->day(1));

            // Transferência mensal para investimentos
            $this->transfer($checking, $investment, 1500, 'Aporte mensal', $month->copy()->day(6));

            if ($m === 3) {
                $this->transfer($checking, $savings, 800, 'Reserva para viagem', $month->copy()->day(25));
            }
        }

        // Compra parcelada (6x) iniciando há 3 meses
        $group = (string) Str::uuid();
        $start = $today->copy()->startOfMonth()->subMonthsNoOverflow(3)->day(15);
        for ($i = 0; $i < 6; $i++) {
            $this->tx('Compras', null, $nubank, 'expense', 349.83, 'Smartphone Samsung ('.($i + 1).'/6)',
                $start->copy()->addMonthsNoOverflow($i), group: $group, allowFuture: true);
        }

        $this->payInvoices($nubank, $checking, $today);
        $this->payInvoices($inter, $checking, $today);

        foreach ([
            'Mercado' => 1400, 'Alimentação' => 900, 'Transporte' => 550, 'Lazer' => 300,
            'Saúde' => 300, 'Compras' => 700, 'Assinaturas' => 100, 'Contas da casa' => 550,
        ] as $name => $amount) {
            Budget::create(['user_id' => $this->user->id, 'category_id' => $this->cat[$name]->id, 'amount' => $amount]);
        }

        foreach ([
            ['Reserva de emergência', 30000, 18500, 10],
            ['Viagem para o Japão', 25000, 7200, 18],
            ['Notebook novo', 9000, 6300, 4],
        ] as [$name, $target, $saved, $months]) {
            Goal::create([
                'user_id' => $this->user->id, 'name' => $name, 'target_amount' => $target,
                'saved_amount' => $saved, 'target_date' => $today->copy()->addMonthsNoOverflow($months)->endOfMonth(),
            ]);
        }
    }

    /** Paga todas as faturas já vencidas, deixando a fatura aberta em aberto. */
    private function payInvoices(CreditCard $card, Account $account, Carbon $today): void
    {
        $totals = Transaction::where('credit_card_id', $card->id)->get()
            ->groupBy(fn (Transaction $t) => $t->transaction_date->day <= $card->closing_day
                ? $t->transaction_date->format('Y-m')
                : $t->transaction_date->copy()->startOfMonth()->addMonth()->format('Y-m'))
            ->map(fn ($txs) => $txs->sum('amount'));

        foreach ($totals as $invoiceMonth => $total) {
            // closing_day < due_day: a fatura vence no próprio mês de referência
            $due = Carbon::createFromFormat('Y-m-d', "{$invoiceMonth}-01")->day($card->due_day);

            if ($due->gte($today)) {
                continue;
            }

            CardInvoicePayment::create([
                'user_id' => $this->user->id, 'credit_card_id' => $card->id, 'account_id' => $account->id,
                'invoice_month' => $invoiceMonth, 'amount' => round($total, 2), 'paid_at' => $due->copy()->subDay(),
            ]);
        }
    }

    private function account(int $bankId, string $name, string $type, float $initial): Account
    {
        return Account::create([
            'user_id' => $this->user->id, 'bank_id' => $bankId, 'name' => $name,
            'type' => $type, 'initial_balance' => $initial,
        ]);
    }

    private function card(int $bankId, string $name, float $limit, int $closing, int $due): CreditCard
    {
        return CreditCard::create([
            'user_id' => $this->user->id, 'bank_id' => $bankId, 'name' => $name,
            'limit' => $limit, 'closing_day' => $closing, 'due_day' => $due,
        ]);
    }

    private function recurring(string $category, ?Account $account, ?CreditCard $card, string $type, float $amount, int $day, string $description): RecurringTransaction
    {
        return RecurringTransaction::create([
            'user_id' => $this->user->id, 'category_id' => $this->cat[$category]->id,
            'account_id' => $account?->id, 'credit_card_id' => $card?->id, 'type' => $type,
            'amount' => $amount, 'description' => $description, 'day_of_month' => $day, 'active' => true,
        ]);
    }

    private function tx(
        string|int $category, Account|int|null $account, CreditCard|int|null $card, string $type, float $amount,
        string $description, Carbon $date, ?int $recurringId = null, ?string $group = null, bool $allowFuture = false,
    ): void {
        if (!$allowFuture && $date->isAfter(Carbon::today())) {
            return;
        }

        Transaction::create([
            'user_id'                  => $this->user->id,
            'category_id'              => is_int($category) ? $category : $this->cat[$category]->id,
            'account_id'               => $account instanceof Account ? $account->id : $account,
            'credit_card_id'           => $card instanceof CreditCard ? $card->id : $card,
            'type'                     => $type,
            'amount'                   => $amount,
            'description'              => $description,
            'transaction_date'         => $date->toDateString(),
            'recurring_transaction_id' => $recurringId,
            'installment_group_id'     => $group,
            'created_at'               => $date,
        ]);
    }

    private function transfer(Account $from, Account $to, float $amount, string $description, Carbon $date): void
    {
        if ($date->isAfter(Carbon::today())) {
            return;
        }

        Transfer::create([
            'user_id' => $this->user->id, 'from_account_id' => $from->id, 'to_account_id' => $to->id,
            'amount' => $amount, 'description' => $description, 'transfer_date' => $date->toDateString(),
        ]);
    }

    private function rand(int $min, int $max): float
    {
        return mt_rand($min * 100, $max * 100) / 100;
    }

    private function pick(array $options): string
    {
        return $options[mt_rand(0, count($options) - 1)];
    }
}
