<?php

namespace App\Services;

use App\Http\Resources\Notification\NotificationResource;
use App\Models\User;

class NotificationService
{
    public static function inbox(User $user, ?int $limit = null): array
    {
        $items = $user->notifications()
            ->latest()
            ->when($limit, fn ($query) => $query->limit($limit))
            ->get();

        return [
            'items' => NotificationResource::collection($items)->resolve(),
            'unreadIds' => $limit && $items->count() === $limit
                ? $user->unreadNotifications()->pluck('id')
                : $items->whereNull('read_at')->pluck('id'),
        ];
    }
}
