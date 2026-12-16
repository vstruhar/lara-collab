<?php

namespace App\Http\Controllers\MyWork;

use App\Http\Controllers\Controller;
use App\Http\Resources\Activity\ActivityResource;
use App\Models\Activity;
use App\Models\Comment;
use App\Models\Project;
use App\Models\User;
use App\Services\PermissionService;
use Illuminate\Database\Eloquent\Relations\MorphTo;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class ActivityController extends Controller
{
    public function index(): Response
    {
        /** @var User $user */
        $user = auth()->user();

        Gate::allowIf(fn (User $user) => $user->can('view activities'));

        $projectIds = PermissionService::projectsThatUserCanAccess($user)->pluck('id');

        return Inertia::render('MyWork/Activity/Index', [
            'activities' => ActivityResource::collection(
                Activity::query()
                    ->whereIn('project_id', $projectIds)
                    ->visibleTo($user)
                    ->filterByQueryString()
                    ->with([
                        'activityCapable' => fn (MorphTo $relation) => $relation->morphWith([
                            Comment::class => ['task:id,project_id,number,name'],
                        ]),
                        'project:id,name',
                        'user:id,name,avatar',
                    ])
                    ->latest()
                    ->orderByDesc('id')
                    ->limit(100)
                    ->get()
            ),
            'dropdowns' => [
                'projects' => Arr::prepend(
                    Project::dropdownValues($projectIds->all()),
                    ['value' => '0', 'label' => 'All projects'],
                ),
            ],
        ]);
    }
}
