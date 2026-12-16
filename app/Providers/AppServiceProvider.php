<?php

namespace App\Providers;

use App\Mcp\TokenAuth;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\ServiceProvider;
use Laravel\Sanctum\Sanctum;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        JsonResource::withoutWrapping();

        // The connection response contains a one-time secret. Tool calls can include private files.
        config(['clockwork.requests.except' => [
            ...config('clockwork.requests.except', []), '/mcp.*', '/account/mcp.*',
        ]]);

        // Only the bearer-only MCP guard may accept project agent credentials.
        Auth::viaRequest('mcp', TokenAuth::resolve(...));
        Sanctum::authenticateAccessTokensUsing(fn ($token, $valid) => $valid && ! TokenAuth::isMcp($token));

        foreach (['info', 'success', 'warning', 'error'] as $type) {
            RedirectResponse::macro(
                $type,
                function ($title, $message = null) use ($type) {
                    return $this->with('flash', ['type' => $type, 'title' => $title, 'message' => $message]);
                }
            );
        }
    }
}
