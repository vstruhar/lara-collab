<?php

namespace App\Exceptions;

use Illuminate\Foundation\Exceptions\Handler as ExceptionHandler;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Throwable;

class Handler extends ExceptionHandler
{
    /**
     * The list of the inputs that are never flashed to the session on validation exceptions.
     *
     * @var array<int, string>
     */
    protected $dontFlash = [
        'current_password',
        'password',
        'password_confirmation',
    ];

    /**
     * Register the exception handling callbacks for the application.
     */
    public function register(): void
    {
        $this->reportable(function (Throwable $e) {
            //
        });
    }

    /**
     * Prepare exception for rendering.
     *
     * @return Throwable
     */
    public function render($request, Throwable $e)
    {
        if ($request->is('mcp', 'mcp/*') || ($request->is('account/mcp', 'account/mcp/*') && $request->expectsJson())) {
            $request->headers->set('Accept', 'application/json');
            $response = parent::render($request, $e);
            if ($e instanceof ValidationException) {
                return $response;
            }

            $status = $response->getStatusCode();

            $headers = $response->headers->has('Retry-After') ? ['Retry-After' => $response->headers->get('Retry-After')] : [];

            return response()->json(['message' => Response::$statusTexts[$status] ?? 'Request failed'], $status, $headers);
        }

        /** @var Response */
        $response = parent::render($request, $e);

        // Precognition clients need Laravel's validation payload and the 204 success header.
        if ($request->isPrecognitive()) {
            return $response;
        }

        if ($request->wantsJson()) {
            if ($e instanceof ValidationException) {
                return $response;
            }

            return response()->json([
                'message' => $e->getMessage(),
                'trace' => $e->getTrace(),
            ], $response->status());
        }

        $status = $response->getStatusCode();
        if ($status < 400 || $request->expectsJson() || ($status === 500 && config('app.debug'))) {
            return $response;
        }

        if (! $request->isMethod('GET') && $status === 419) {
            return back()->error('The page has expired', 'Please refresh your page and try again.');
        }

        if (! $request->isMethod('GET') && $status === 403) {
            return back()->error('Unauthorized', 'You do not have the necessary permissions to perform this action.');
        }

        // The database may be unavailable, so skip the shared role and inbox queries.
        Inertia::flushShared();

        return Inertia::render('Error', [
            'status' => $status,
            'canRetry' => $request->isMethod('GET') && ($status >= 500 || in_array($status, [419, 429])),
        ])->toResponse($request)
            ->withHeaders($e instanceof HttpExceptionInterface ? $e->getHeaders() : [])
            ->setStatusCode($status);
    }
}
