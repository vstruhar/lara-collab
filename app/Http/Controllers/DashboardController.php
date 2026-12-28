<?php

namespace App\Http\Controllers;

use App\Models\Comment;
use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function index(): Response
    {
        /** @var User $user */
        $user = auth()->user();
        $projectIds = Project::visibleTo($user)->select('id');

        $assignments = fn () => once(fn () => Task::whereIn('project_id', $projectIds)
            ->openAssignmentsFor($user)
            ->with('project:id,name')
            ->orderByRaw('due_on IS NULL')
            ->orderBy('due_on')
            ->latest('assigned_at')
            ->latest('id')
            ->get());
        $today = today();
        $byDeadline = fn () => once(fn () => $assignments()->partition(fn (Task $task) => $task->due_on?->isBefore($today)));

        return Inertia::render('Dashboard/Index', [
            'projects' => fn () => Project::visibleTo($user)
                ->select('id', 'name', 'icon_color', 'icon_path', 'client_company_id')
                ->with('clientCompany:id,name')
                ->withTaskCountsFor($user)
                ->withExists('favoritedByAuthUser AS favorite')
                ->orderBy('favorite', 'desc')
                ->orderBy('name', 'asc')
                ->get(),
            'overdueTasks' => fn () => $byDeadline()[0]->values(),
            'remainingTasks' => fn () => $byDeadline()[1]->values(),
            'recentlyAssignedTasks' => fn () => $assignments()
                ->where('assigned_to_user_id', $user->id)
                ->whereNull('completed_at')
                ->whereNotNull('assigned_at')
                ->sortBy([['assigned_at', 'desc'], ['id', 'desc']])
                ->take(10)
                ->values(),
            'recentComments' => fn () => Comment::visibleTo($user)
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
                ->when(request('comments') !== 'all', fn ($query) => $query
                    ->selectRaw('comments.*, count(*) over () as total')
                    ->limit(3))
                ->latest()
                ->latest('id')
                ->get(),
        ]);
    }
}
