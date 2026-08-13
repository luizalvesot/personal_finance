<?php

namespace App\Services;

use App\Models\Transaction;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class TransactionService
{
    public function create(User $user, array $data): Transaction
    {
        $installments = (int) ($data['installments'] ?? 1);
        unset($data['installments']);

        if ($installments < 2) {
            return $user->transactions()->create($data);
        }

        $total      = (float) $data['amount'];
        $perInstall = round($total / $installments, 2);
        $baseDate   = Carbon::parse($data['transaction_date']);
        $baseDesc   = $data['description'];
        $groupId    = (string) Str::uuid();

        return DB::transaction(function () use ($user, $data, $installments, $total, $perInstall, $baseDate, $baseDesc, $groupId) {
            $first = null;
            for ($i = 1; $i <= $installments; $i++) {
                $tx = $user->transactions()->create(array_merge($data, [
                    'amount'               => $i === $installments
                        ? round($total - $perInstall * ($installments - 1), 2)
                        : $perInstall,
                    'description'          => "{$baseDesc} ({$i}/{$installments})",
                    'transaction_date'     => $baseDate->copy()->addMonthsNoOverflow($i - 1)->toDateString(),
                    'installment_group_id' => $groupId,
                ]));

                if ($i === 1) {
                    $first = $tx;
                }
            }

            return $first;
        });
    }

    public function update(Transaction $transaction, array $data): Transaction
    {
        if (isset($data['description'])
            && $data['description'] !== $transaction->description
            && $transaction->installment_group_id
        ) {
            $this->propagateDescription($transaction, $data['description']);
            unset($data['description']);
        }

        $transaction->update($data);
        return $transaction->fresh(['category', 'account', 'creditCard']);
    }

    private function propagateDescription(Transaction $edited, string $newDescription): void
    {
        // Remove o sufixo de parcela da nova descrição caso o usuário o tenha incluído
        $newBase = preg_replace('/\s*\(\d+\/\d+\)\s*$/', '', $newDescription);

        $siblings = Transaction::where('installment_group_id', $edited->installment_group_id)->get();

        foreach ($siblings as $sibling) {
            // Extrai o sufixo (N/Total) original da parcela
            preg_match('/\((\d+\/\d+)\)$/', $sibling->description, $matches);
            $suffix = isset($matches[1]) ? " ({$matches[1]})" : '';
            $sibling->update(['description' => $newBase . $suffix]);
        }
    }
}
