<?php

namespace App\Mcp;

use App\Models\User;
use Illuminate\Http\Request;
use Laravel\Sanctum\PersonalAccessToken;

final class TokenAuth
{
    public static function isMcp(PersonalAccessToken $token): bool
    {
        return in_array('mcp:read', $token->abilities ?? [], true);
    }

    public static function resolve(Request $request): ?User
    {
        $secret = $request->bearerToken();
        if (! $secret || ! $request->routeIs('mcp.server', 'mcp.download')) {
            return null;
        }

        $token = PersonalAccessToken::findToken($secret);
        $minutes = config('sanctum.expiration');
        if (! $token || ! self::isMcp($token) || $token->expires_at?->isPast()
            || ($minutes && $token->created_at->lte(now()->subMinutes($minutes)))
            || ! $token->tokenable instanceof User || $token->tokenable->archived_at) {
            return null;
        }

        $token->forceFill(['last_used_at' => now()])->save();

        return $token->tokenable->withAccessToken($token);
    }
}
