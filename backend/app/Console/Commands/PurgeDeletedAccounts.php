<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class PurgeDeletedAccounts extends Command
{
    protected $signature = 'app:purge-deleted-accounts';

    protected $description = 'Exclui definitivamente as contas cujo prazo de carência de exclusão (LGPD) já expirou';

    public function handle(): int
    {
        $deadline = now()->subDays((int) config('finance.account_deletion_grace_days'));

        $users = User::whereNotNull('deletion_requested_at')
            ->where('deletion_requested_at', '<=', $deadline)
            ->get();

        foreach ($users as $user) {
            // Comprovantes ficam em disco fora do banco — o cascadeOnDelete das FKs
            // limpa as linhas, mas não os arquivos físicos.
            Storage::disk('local')->deleteDirectory('receipts/' . $user->id);

            $user->tokens()->delete();
            DB::table('sessions')->where('user_id', $user->id)->delete();
            $user->delete();

            $this->info("Conta #{$user->id} ({$user->email}) excluída definitivamente.");
        }

        $this->info(count($users) . ' conta(s) excluída(s).');

        return self::SUCCESS;
    }
}
