<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Account\StoreAccountRequest;
use App\Http\Requests\Account\UpdateAccountRequest;
use App\Http\Resources\AccountResource;
use App\Models\Account;
use App\Services\AccountService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AccountController extends Controller
{
    public function __construct(private AccountService $service) {}

    public function index(Request $request): JsonResponse
    {
        $accounts = $request->user()->accounts()->with('bank')->get();
        return AccountResource::collection($accounts)->response();
    }

    public function store(StoreAccountRequest $request): JsonResponse
    {
        $account = $this->service->create($request->user(), $request->validated());
        return (new AccountResource($account->load('bank')))->response()->setStatusCode(201);
    }

    public function show(Request $request, Account $account): JsonResponse
    {
        $this->authorize('view', $account);
        return (new AccountResource($account->load('bank')))->response();
    }

    public function update(UpdateAccountRequest $request, Account $account): JsonResponse
    {
        $this->authorize('update', $account);
        $account = $this->service->update($account, $request->validated());
        return (new AccountResource($account))->response();
    }

    public function destroy(Request $request, Account $account): JsonResponse
    {
        $this->authorize('delete', $account);
        $account->delete();
        return response()->json(null, 204);
    }
}
