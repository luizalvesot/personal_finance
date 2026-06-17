<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\CreditCard\StoreCreditCardRequest;
use App\Http\Requests\CreditCard\UpdateCreditCardRequest;
use App\Http\Resources\CreditCardResource;
use App\Models\CreditCard;
use App\Services\CreditCardService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CreditCardController extends Controller
{
    public function __construct(private CreditCardService $service) {}

    public function index(Request $request): JsonResponse
    {
        $cards = $request->user()->creditCards()->with('bank')->get();
        return CreditCardResource::collection($cards)->response();
    }

    public function store(StoreCreditCardRequest $request): JsonResponse
    {
        $card = $this->service->create($request->user(), $request->validated());
        return (new CreditCardResource($card->load('bank')))->response()->setStatusCode(201);
    }

    public function show(Request $request, CreditCard $creditCard): JsonResponse
    {
        $this->authorize('view', $creditCard);
        return (new CreditCardResource($creditCard->load('bank')))->response();
    }

    public function update(UpdateCreditCardRequest $request, CreditCard $creditCard): JsonResponse
    {
        $this->authorize('update', $creditCard);
        $creditCard = $this->service->update($creditCard, $request->validated());
        return (new CreditCardResource($creditCard))->response();
    }

    public function destroy(Request $request, CreditCard $creditCard): JsonResponse
    {
        $this->authorize('delete', $creditCard);
        $creditCard->delete();
        return response()->json(null, 204);
    }
}
