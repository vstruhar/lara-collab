<?php

namespace App\Http\Controllers;

use App\Models\Comment;
use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use App\Services\PermissionService;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function index(): Response
    {
        /** @var User $user */
        $user = auth()->user();
        $projectIds = PermissionService::projectsThatUserCanAccess($user)->pluck('id');

        $assignments = Task::whereIn('project_id', $projectIds)
            ->visibleTo($user)
            ->whereNull('completed_at')
            ->where('assigned_to_user_id', $user->id)
            ->withoutGlobalScope('ordered')
            ->with(['project:id,name', 'taskGroup:id,name', 'priority:id,label,color'])
            ->orderByRaw('due_on IS NULL')
            ->orderBy('due_on')
            ->latest('assigned_at')
            ->latest('id')
            ->get(['id', 'name', 'number', 'due_on', 'assigned_at', 'group_id', 'project_id', 'priority_id']);

        $today = today();
        [$overdue, $remaining] = $assignments->partition(fn (Task $task) => $task->due_on?->isBefore($today));

        return Inertia::render('Dashboard/Index', [
            'projects' => Project::whereIn('id', $projectIds)
                ->with([
                    'clientCompany:id,name',
                ])
                ->withCount([
                    'tasks AS all_tasks_count' => fn ($query) => $query->visibleTo($user),
                    'tasks AS completed_tasks_count' => fn ($query) => $query->visibleTo($user)->whereNotNull('completed_at'),
                    'tasks AS overdue_tasks_count' => fn ($query) => $query->visibleTo($user)->whereNull('completed_at')->whereDate('due_on', '<', now()),
                ])
                ->withExists('favoritedByAuthUser AS favorite')
                ->orderBy('favorite', 'desc')
                ->orderBy('name', 'asc')
                ->get(['id', 'name']),
            'overdueTasks' => $overdue->values(),
            'remainingTasks' => $remaining->values(),
            'recentlyAssignedTasks' => $assignments->whereNotNull('assigned_at')
                ->sortBy([['assigned_at', 'desc'], ['id', 'desc']])
                ->take(10)
                ->values(),
            'recentComments' => Comment::query()
                ->whereHas('task', function ($query) use ($projectIds, $user) {
                    $query->whereIn('project_id', $projectIds)
                        ->visibleTo($user)
                        ->where('assigned_to_user_id', $user->id);
                })
                ->with([
                    'task:id,name,project_id',
                    'task.project:id,name',
                    'user:id,name,avatar',
                ])
                ->latest()
                ->get(),
        ]);
    }
}
