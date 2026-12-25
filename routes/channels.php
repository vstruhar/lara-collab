<?php

use App\Models\Comment;
use App\Models\Project;
use App\Services\PermissionService;
use Illuminate\Support\Facades\Broadcast;

/*
|--------------------------------------------------------------------------
| Broadcast Channels
|--------------------------------------------------------------------------
*/

Broadcast::channel('App.Models.User.{id}', function ($user, $id) {
    return (int) $user->id === (int) $id;
});

Broadcast::channel('App.Models.Project.{id}', function ($user, int $id) {
    $users = PermissionService::usersWithAccessToProject(
        Project::findOrFail($id)
    );

    return $users->contains(fn ($u) => $u['id'] === $user->id);
});

Broadcast::channel('App.Models.Project.{id}.internal', function ($user, int $id) {
    if ($user->hasRole('client')) {
        return false;
    }

    $users = PermissionService::usersWithAccessToProject(
        Project::findOrFail($id)
    );

    return $users->contains(fn ($u) => $u['id'] === $user->id);
});

Broadcast::channel('App.Models.Project.{id}.team-comments', function ($user, int $id) {
    return Comment::canViewInternal($user) && Project::visibleTo($user)->whereKey($id)->exists();
});
