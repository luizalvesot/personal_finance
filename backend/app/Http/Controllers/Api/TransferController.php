<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Account;
use App\Models\Transfer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class TransferController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $transfers = Transfer::where('user_id', auth()->id())
            ->with(['fromAccount', 'toAccount'])
            ->orderByDesc('transfer_date')
            ->orderByDesc('id')
            ->get()
            ->map(fn($t) => [
                'id'              => $t->id,
                'from_account_id' => $t->from_account_id,
                'to_account_id'   => $t->to_account_id,
                'from_account'    => $t->fromAccount?->name,
                'to_account'      => $t->toAccount?->name,
                'amount'          => $t->amount,
                'description'     => $t->description,
                'transfer_date'   => $t->transfer_date->toDateString(),
            ]);

        return response()->json(['data' => $transfers]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'from_account_id' => ['required', 'integer'],
            'to_account_id'   => ['required', 'integer', 'different:from_account_id'],
            'amount'          => ['required', 'numeric', 'min:0.01'],
            'description'     => ['nullable', 'string', 'max:255'],
            'transfer_date'   => ['required', 'date'],
        ]);

        $userId = auth()->id();

        $from = Account::where('user_id', $userId)->find($data['from_account_id']);
        $to   = Account::where('user_id', $userId)->find($data['to_account_id']);

        if (!$from || !$to) {
            throw ValidationException::withMessages(['from_account_id' => 'Conta inválida.']);
        }

        $transfer = Transfer::create([
            'user_id'         => $userId,
            'from_account_id' => $from->id,
            'to_account_id'   => $to->id,
            'amount'          => $data['amount'],
            'description'     => $data['description'] ?? null,
            'transfer_date'   => $data['transfer_date'],
        ]);

        return response()->json([
            'data' => [
                'id'            => $transfer->id,
                'from_account'  => $from->name,
                'to_account'    => $to->name,
                'amount'        => $transfer->amount,
                'description'   => $transfer->description,
                'transfer_date' => $transfer->transfer_date->toDateString(),
            ],
        ], 201);
    }

    public function destroy(int $id): JsonResponse
    {
        $transfer = Transfer::findOrFail($id);
        abort_if($transfer->user_id !== auth()->id(), 403);
        $transfer->delete();

        return response()->json(['message' => 'Transferência removida.']);
    }
}
