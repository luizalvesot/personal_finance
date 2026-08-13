<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Goal;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class GoalController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $goals = Goal::where('user_id', auth()->id())->orderBy('target_date')->get();
        return response()->json(['data' => $goals]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name'          => ['required', 'string', 'max:100'],
            'target_amount' => ['required', 'numeric', 'min:0.01'],
            'saved_amount'  => ['sometimes', 'numeric', 'min:0'],
            'target_date'   => ['sometimes', 'nullable', 'date', 'after:today'],
        ]);

        $goal = Goal::create(array_merge($validated, ['user_id' => auth()->id()]));

        return response()->json(['data' => $goal], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $goal = Goal::findOrFail($id);
        abort_if($goal->user_id !== auth()->id(), 403);

        $validated = $request->validate([
            'name'          => ['sometimes', 'string', 'max:100'],
            'target_amount' => ['sometimes', 'numeric', 'min:0.01'],
            'saved_amount'  => ['sometimes', 'numeric', 'min:0'],
            'target_date'   => ['sometimes', 'nullable', 'date', 'after:today'],
        ]);

        $goal->update($validated);

        return response()->json(['data' => $goal->fresh()]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $goal = Goal::findOrFail($id);
        abort_if($goal->user_id !== auth()->id(), 403);
        $goal->delete();
        return response()->json(null, 204);
    }
}
