<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\Account;
use App\Models\Budget;
use App\Models\CardInvoicePayment;
use App\Models\Category;
use App\Models\CreditCard;
use App\Models\Goal;
use App\Models\RecurringTransaction;
use App\Models\Transaction;
use App\Models\Transfer;
use App\Notifications\AccountDeletionScheduled;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Symfony\Component\HttpFoundation\StreamedResponse;

class UserController extends Controller
{
    public function changePassword(Request $request): JsonResponse
    {
        $request->validate([
            'current_password'      => ['required', 'string'],
            'password'              => ['required', 'string', 'min:8', 'confirmed'],
            'password_confirmation' => ['required', 'string'],
        ]);

        $user = $request->user();

        if (!Hash::check($request->current_password, $user->password)) {
            return response()->json([
                'message' => 'Senha atual incorreta.',
                'errors'  => ['current_password' => ['Senha atual incorreta.']],
            ], 422);
        }

        $user->update(['password' => Hash::make($request->password)]);

        return response()->json(['message' => 'Senha alterada com sucesso.']);
    }

    public function requestDeletion(Request $request): JsonResponse
    {
        $request->validate([
            'current_password' => ['required', 'string'],
        ]);

        $user = $request->user();

        if (!Hash::check($request->current_password, $user->password)) {
            return response()->json([
                'message' => 'Senha atual incorreta.',
                'errors'  => ['current_password' => ['Senha atual incorreta.']],
            ], 422);
        }

        if ($user->hasPendingDeletion()) {
            return response()->json(['message' => 'A exclusão desta conta já está agendada.'], 422);
        }

        // deletion_requested_at é intencionalmente não-fillable (mesmo padrão dos campos two_factor_*),
        // então precisa ser atribuído direto e salvo — update() com mass assignment ignora silenciosamente.
        $user->deletion_requested_at = now();
        $user->save();

        $scheduledFor = $user->deletion_requested_at
            ->copy()
            ->addDays((int) config('finance.account_deletion_grace_days'));

        try {
            $user->notify(new AccountDeletionScheduled($scheduledFor));
        } catch (\Throwable $e) {
            Log::warning('Falha ao enviar e-mail de exclusão de conta agendada.', ['user_id' => $user->id, 'error' => $e->getMessage()]);
        }

        return response()->json(new UserResource($user->fresh()->load('preference')));
    }

    public function cancelDeletion(Request $request): JsonResponse
    {
        $user = $request->user();

        if (!$user->hasPendingDeletion()) {
            return response()->json(['message' => 'Não há exclusão agendada para esta conta.'], 422);
        }

        $user->deletion_requested_at = null;
        $user->save();

        return response()->json(new UserResource($user->fresh()->load('preference')));
    }

    public function exportData(Request $request): StreamedResponse
    {
        $user = $request->user();

        $data = [
            'exported_at' => now()->toIso8601String(),
            'user' => [
                'name'               => $user->name,
                'email'              => $user->email,
                'email_verified_at'  => $user->email_verified_at,
                'created_at'         => $user->created_at,
            ],
            'preferences' => $user->preference?->only(['theme', 'updated_at']),
            'accounts' => Account::where('user_id', $user->id)->get()
                ->makeHidden(['user_id'])->toArray(),
            'credit_cards' => CreditCard::where('user_id', $user->id)->get()
                ->makeHidden(['user_id'])->toArray(),
            'categories' => Category::where('user_id', $user->id)->get()
                ->makeHidden(['user_id'])->toArray(),
            'transactions' => Transaction::where('user_id', $user->id)->get()
                ->makeHidden(['user_id', 'receipt_path'])->toArray(),
            'transfers' => Transfer::where('user_id', $user->id)->get()
                ->makeHidden(['user_id'])->toArray(),
            'budgets' => Budget::where('user_id', $user->id)->get()
                ->makeHidden(['user_id'])->toArray(),
            'goals' => Goal::where('user_id', $user->id)->get()
                ->makeHidden(['user_id'])->toArray(),
            'recurring_transactions' => RecurringTransaction::where('user_id', $user->id)->get()
                ->makeHidden(['user_id'])->toArray(),
            'card_invoice_payments' => CardInvoicePayment::where('user_id', $user->id)->get()
                ->makeHidden(['user_id'])->toArray(),
            '_note' => 'Comprovantes anexados a transações não estão incluídos neste arquivo — baixe-os individualmente pela tela de Transações.',
        ];

        $filename = 'meus-dados-' . now()->format('Y-m-d') . '.json';

        return response()->streamDownload(function () use ($data) {
            echo json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
        }, $filename, [
            'Content-Type' => 'application/json',
        ]);
    }
}
