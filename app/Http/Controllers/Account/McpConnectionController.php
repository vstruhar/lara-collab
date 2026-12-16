<?php

namespace App\Http\Controllers\Account;

use App\Http\Controllers\Controller;
use App\Mcp\TokenAuth;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Laravel\Sanctum\PersonalAccessToken;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class McpConnectionController extends Controller
{
    public function index(Request $request): Response
    {
        return Inertia::render('Account/McpConnections', [
            'endpoint' => route('mcp.server'),
            'connections' => $request->user()->tokens()->latest()->get()
                ->filter(TokenAuth::isMcp(...))->values()->map(fn (PersonalAccessToken $token) => [
                    'id' => $token->id,
                    'name' => $token->name,
                    'writable' => $token->can('mcp:write'),
                    'last_used_at' => $token->last_used_at,
                    'expires_at' => $token->expires_at,
                ]),
        ]);
    }

    public function adapter(): BinaryFileResponse
    {
        return response()->download(base_path('scripts/mcp-stdio.mjs'), 'mcp-stdio.mjs', ['Content-Type' => 'application/octet-stream']);
    }

    public function store(Request $request): JsonResponse
    {
        $input = $request->validate([
            'name' => ['required', 'string', 'max:80'],
            'mode' => ['required', 'in:read,write'],
        ]);
        $abilities = $input['mode'] === 'write' ? ['mcp:read', 'mcp:write'] : ['mcp:read'];
        $token = $request->user()->createToken($input['name'], $abilities);

        return response()->json(['token' => $token->plainTextToken], 201, ['Cache-Control' => 'no-store']);
    }

    public function destroy(Request $request, int $connection): JsonResponse
    {
        $token = $request->user()->tokens()->findOrFail($connection);
        abort_unless(TokenAuth::isMcp($token), 404);
        $token->delete();

        return response()->json(null, 204);
    }
}
