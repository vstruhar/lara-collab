<?php

namespace App\Http\Controllers;

use App\Actions\Task\CreateTask;
use App\Actions\Task\UpdateTask;
use App\Events\Task\TaskDeleted;
use App\Events\Task\TaskGroupChanged;
use App\Events\Task\TaskOrderChanged;
use App\Events\Task\TaskRestored;
use App\Events\Task\TaskUpdated;
use App\Http\Requests\Task\StoreTaskRequest;
use App\Http\Requests\Task\UpdateTaskRequest;
use App\Http\Resources\TaskPriorityResource;
use App\Models\Label;
use App\Models\OwnerCompany;
use App\Models\Project;
use App\Models\Task;
use App\Models\TaskGroup;
use App\Models\TaskPriority;
use App\Services\PermissionService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class TaskController extends Controller
{
    private const TASKS_PER_GROUP = 10;

    public function index(Request $request, Project $project, ?Task $task = null): Response
    {
        $this->authorize('viewAny', [Task::class, $project]);

        $groups = $project
            ->taskGroups()
            ->when($request->has('archived'), fn ($query) => $query->onlyArchived())
            ->get();

        $groupedTasks = [];
        $remainingTasks = [];
        $taskGroups = $request->has('archived') ? $project->taskGroups()->get() : $groups;

        foreach ($taskGroups as $group) {
            $query = $this->groupTasks($request, $project, $group);

            if ($request->has('archived')) {
                $groupedTasks[$group->id] = $query->onlyArchived()->get();

                continue;
            }

            $page = $this->taskPage($query, $task);
            $groupedTasks[$group->id] = $page['tasks'];
            $remainingTasks[$group->id] = $page['remaining'];
        }

        return Inertia::render('Projects/Tasks/Index', [
            'project' => $project,
            'usersWithAccessToProject' => PermissionService::usersWithAccessToProject($project),
            'labels' => Label::get(['id', 'name', 'color']),
            'priorities' => TaskPriorityResource::collection(TaskPriority::orderBy('order')->get()),
            'taskGroups' => $groups,
            'groupedTasks' => $groupedTasks,
            'remainingTasks' => $remainingTasks,
            'openedTask' => $task ? $task->loadDefault() : null,
            'currency' => [
                'symbol' => $project->clientCompany()->first()?->currency?->symbol ?? OwnerCompany::first()?->currency?->symbol,
            ],
        ]);
    }

    public function more(Request $request, Project $project, int $taskGroupId): JsonResponse
    {
        $this->authorize('viewAny', [Task::class, $project]);

        $taskGroup = $project->taskGroups()->findOrFail($taskGroupId);
        $validated = $request->validate([
            'loaded' => ['present', 'array', 'list'],
            'loaded.*' => ['integer'],
        ]);

        // A task may have moved or been opened directly since the first page.
        $query = $this->groupTasks($request, $project, $taskGroup)
            ->whereIntegerNotInRaw('tasks.id', $validated['loaded']);

        return response()->json($this->taskPage($query));
    }

    private function groupTasks(Request $request, Project $project, TaskGroup $group): Builder
    {
        return Task::query()
            ->withoutGlobalScope('ordered')
            ->where('tasks.project_id', $project->id)
            ->where('tasks.group_id', $group->id)
            ->searchByQueryString()
            ->filterByQueryString()
            ->visibleTo($request->user())
            ->withDefault()
            ->when($project->isArchived(), fn ($query) => $query->with(['project' => fn ($query) => $query->withArchived()]))
            ->when($request->input('sort.priority'), function ($query, $direction) {
                $query->leftJoin('task_priorities', 'tasks.priority_id', '=', 'task_priorities.id')
                    ->orderByRaw('tasks.priority_id IS NULL')
                    ->orderBy('task_priorities.order', $direction === 'asc' ? 'asc' : 'desc')
                    ->select('tasks.*');
            })
            ->orderByRaw('COALESCE(tasks.ordered_at, tasks.created_at) DESC')
            ->orderBy('tasks.order_column')
            ->orderByDesc('tasks.id');
    }

    private function taskPage(Builder $query, ?Task $openedTask = null): array
    {
        $tasks = (clone $query)->limit(self::TASKS_PER_GROUP)->get();
        $remaining = 0;

        if ($tasks->count() === self::TASKS_PER_GROUP) {
            // The client appends a directly opened task if it is outside this page.
            if ($openedTask && $openedTask->group_id == $tasks->first()->group_id && ! $tasks->contains($openedTask)) {
                $tasks->pop();
            }

            $remaining = $query->whereIntegerNotInRaw('tasks.id', $tasks->modelKeys())
                ->when($openedTask, fn ($query) => $query->whereKeyNot($openedTask->id))
                ->count();
        }

        return ['tasks' => $tasks, 'remaining' => $remaining];
    }

    public function store(StoreTaskRequest $request, Project $project): RedirectResponse
    {
        $this->authorize('create', [Task::class, $project]);

        (new CreateTask)->create($project, $request->validated());

        return redirect()->route('projects.tasks', $project)->success('Task added', 'A new task was successfully added.');
    }

    public function update(UpdateTaskRequest $request, Project $project, Task $task): JsonResponse
    {
        $this->authorize('update', [$task, $project]);

        return response()->json((new UpdateTask)->update($task, $request->validated()));
    }

    private function saveTaskOrder(array $taskIds): void
    {
        // Give the reordered rows a shared timestamp so their positions decide the order.
        Task::setNewOrder($taskIds);
        Task::whereKey($taskIds)->update(['ordered_at' => now()]);
    }

    public function reorder(Request $request, Project $project): JsonResponse
    {
        $this->authorize('reorder', [Task::class, $project]);

        $taskIds = $this->taskIdsInProject($project, $request->input('ids', []));

        if ($taskIds !== []) {
            $this->saveTaskOrder($taskIds);
        }

        TaskOrderChanged::dispatch(
            $project->id,
            $request->integer('group_id'),
            $taskIds,
            $this->movedTaskId($project, $request->input('task_id'), $taskIds),
        );

        return response()->json();
    }

    public function move(Request $request, Project $project): JsonResponse
    {
        $this->authorize('reorder', [Task::class, $project]);

        $taskIds = $this->taskIdsInProject($project, $request->input('ids', []));
        $toGroupId = $request->integer('to_group_id');
        $fromGroupId = $request->integer('from_group_id');
        $groupIds = array_unique([$fromGroupId, $toGroupId]);

        abort_unless($project->taskGroups()->whereKey($groupIds)->count() === count($groupIds), 404);

        if ($taskIds !== []) {
            $this->saveTaskOrder($taskIds);
            $this->moveTasksToGroup($project, $taskIds, $toGroupId);
        }

        TaskGroupChanged::dispatch(
            $project->id,
            $fromGroupId,
            $toGroupId,
            $taskIds,
            $this->movedTaskId($project, $request->input('task_id'), $taskIds),
        );

        return response()->json();
    }

    public function complete(Request $request, Project $project, Task $task): JsonResponse
    {
        $this->authorize('complete', [Task::class, $project]);

        $task->update([
            'completed_at' => ($request->completed === true) ? now() : null,
        ]);
        TaskUpdated::dispatch($task, 'completed_at');

        return response()->json();
    }

    public function destroy(Project $project, Task $task): RedirectResponse
    {
        $this->authorize('delete', [$task, $project]);

        $task->archive();
        TaskDeleted::dispatch($task);

        return redirect()->back()->success('Task archived', 'The task was successfully archived.');
    }

    public function restore(Project $project, Task $task)
    {

        $this->authorize('restore', [$task, $project]);

        $task->unArchive();
        TaskRestored::dispatch($task);

        return redirect()->back()->success('Task restored', 'The restoring of the Task was completed successfully.');
    }

    /**
     * @param  array<int, int>  $taskIds
     */
    private function moveTasksToGroup(Project $project, array $taskIds, int $toGroupId): void
    {
        $tasks = Task::query()
            ->whereBelongsTo($project)
            ->whereIn('id', $taskIds)
            ->get();

        $movedTasks = $tasks->filter(
            fn (Task $task): bool => (int) $task->group_id !== $toGroupId,
        );
        $unchangedIds = $tasks
            ->reject(fn (Task $task): bool => (int) $task->group_id !== $toGroupId)
            ->modelKeys();

        foreach ($movedTasks as $movedTask) {
            $movedTask->update(['group_id' => $toGroupId]);
        }

        if ($unchangedIds === []) {
            return;
        }

        Task::query()
            ->whereBelongsTo($project)
            ->whereIn('id', $unchangedIds)
            ->update(['group_id' => $toGroupId]);
    }

    /**
     * @param  array<int, mixed>  $ids
     * @return array<int, int>
     */
    private function taskIdsInProject(Project $project, array $ids): array
    {
        $requestedIds = collect($ids)->map(fn ($id) => (int) $id)->filter()->values();

        if ($requestedIds->isEmpty()) {
            return [];
        }

        $projectTaskIds = Task::query()
            ->whereBelongsTo($project)
            ->whereIn('id', $requestedIds)
            ->pluck('id');

        return $requestedIds
            ->filter(fn (int $id) => $projectTaskIds->contains($id))
            ->values()
            ->all();
    }

    /**
     * @param  array<int, int>  $taskIds
     */
    private function movedTaskId(Project $project, mixed $taskId, array $taskIds): int
    {
        $movedTaskId = (int) $taskId;

        if (in_array($movedTaskId, $taskIds, true)) {
            return $movedTaskId;
        }

        $taskBelongsToProject = Task::query()
            ->whereBelongsTo($project)
            ->whereKey($movedTaskId)
            ->exists();

        return $taskBelongsToProject ? $movedTaskId : 0;
    }
}
