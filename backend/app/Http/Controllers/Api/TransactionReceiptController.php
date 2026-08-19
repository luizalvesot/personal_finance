<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Transaction\UploadReceiptRequest;
use App\Models\Transaction;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class TransactionReceiptController extends Controller
{
    public function store(UploadReceiptRequest $request, Transaction $transaction): JsonResponse
    {
        $this->authorize('update', $transaction);

        if ($transaction->receipt_path) {
            Storage::disk('local')->delete($transaction->receipt_path);
        }

        $file = $request->file('receipt');
        // store() gera um nome de arquivo aleatório — o nome original nunca vira parte do caminho no disco.
        $path = $file->store('receipts/' . $transaction->user_id, 'local');

        $transaction->update([
            'receipt_path'           => $path,
            'receipt_mime'           => $file->getMimeType(),
            'receipt_original_name'  => substr($file->getClientOriginalName(), 0, 255),
        ]);

        return response()->json([
            'data' => [
                'has_receipt'            => true,
                'receipt_original_name'  => $transaction->receipt_original_name,
            ],
        ], 201);
    }

    public function show(Request $request, Transaction $transaction): StreamedResponse
    {
        $this->authorize('view', $transaction);

        abort_unless(
            $transaction->receipt_path && Storage::disk('local')->exists($transaction->receipt_path),
            404
        );

        return Storage::disk('local')->response(
            $transaction->receipt_path,
            $transaction->receipt_original_name ?? 'comprovante',
            ['Content-Type' => $transaction->receipt_mime]
        );
    }

    public function destroy(Request $request, Transaction $transaction): JsonResponse
    {
        $this->authorize('update', $transaction);

        if ($transaction->receipt_path) {
            Storage::disk('local')->delete($transaction->receipt_path);
        }

        $transaction->update([
            'receipt_path'          => null,
            'receipt_mime'          => null,
            'receipt_original_name' => null,
        ]);

        return response()->json(null, 204);
    }
}
