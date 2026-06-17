<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\UserPreference\UpdateUserPreferenceRequest;
use App\Http\Resources\UserResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class UserPreferenceController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        $preference = $request->user()->preference;
        $this->authorize('view', $preference);

        return response()->json([
            'data' => [
                'theme'      => $preference->theme,
                'updated_at' => $preference->updated_at,
            ],
        ]);
    }

    public function update(UpdateUserPreferenceRequest $request): JsonResponse
    {
        $preference = $request->user()->preference;
        $this->authorize('update', $preference);

        $preference->update($request->validated());

        return response()->json([
            'data' => [
                'theme'      => $preference->theme,
                'updated_at' => $preference->updated_at,
            ],
        ]);
    }
}
