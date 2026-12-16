<?php

namespace App\Http\Controllers\Account;

use App\Http\Controllers\Controller;
use App\Services\NotificationService;
use Illuminate\Http\Request;
use Illuminate\Notifications\DatabaseNotification;
use Inertia\Inertia;
use Inertia\Response;

class NotificationController extends Controller
{
    public function index(Request $request): Response
    {
        return Inertia::render('Account/Notifications/Index', [
            'inbox' => fn () => NotificationService::inbox($request->user()),
        ]);
    }

    public function read(DatabaseNotification $notification)
    {
        if ($notification->notifiable_type !== auth()->user()->getMorphClass()
            || $notification->notifiable_id !== auth()->id()) {
            abort(403);
        }

        $notification->markAsRead();

        return response()->json();
    }

    public function readAll()
    {
        auth()->user()->unreadNotifications()->update(['read_at' => now()]);

        return response()->json();
    }
}
