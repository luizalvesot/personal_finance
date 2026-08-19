<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\TwoFactorService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class TwoFactorController extends Controller
{
    public function __construct(private TwoFactorService $service) {}

    public function enable(Request $request): JsonResponse
    {
        $user = $request->user();

        abort_if($user->hasTwoFactorEnabled(), 422, 'A autenticação de dois fatores já está ativada.');

        $secret = $this->service->generateSecret();
        $user->two_factor_secret = $secret;
        $user->two_factor_confirmed_at = null;
        $user->save();

        return response()->json([
            'data' => [
                'secret'  => $secret,
                'qr_code' => $this->service->qrCodeSvgDataUri($user, $secret),
            ],
        ]);
    }

    public function confirm(Request $request): JsonResponse
    {
        $request->validate(['code' => ['required', 'string']]);

        $user = $request->user();

        abort_if(!$user->two_factor_secret, 422, 'Ative a autenticação de dois fatores primeiro.');

        if (!$this->service->verifyCode($user->two_factor_secret, $request->code)) {
            return response()->json(['message' => 'Código inválido.'], 422);
        }

        $recoveryCodes = $this->service->generateRecoveryCodes();

        $user->two_factor_confirmed_at = now();
        $user->two_factor_recovery_codes = $this->service->hashRecoveryCodes($recoveryCodes);
        $user->save();

        return response()->json([
            'data' => [
                'recovery_codes' => $recoveryCodes,
            ],
        ]);
    }

    public function disable(Request $request): JsonResponse
    {
        $request->validate(['password' => ['required', 'string']]);

        $user = $request->user();

        if (!Hash::check($request->password, $user->password)) {
            return response()->json(['message' => 'Senha incorreta.'], 422);
        }

        $user->two_factor_secret = null;
        $user->two_factor_recovery_codes = null;
        $user->two_factor_confirmed_at = null;
        $user->save();

        return response()->json(['message' => 'Autenticação de dois fatores desativada.']);
    }
}
