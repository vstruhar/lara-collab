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
use App\Models\TaskRecurrence;
use App\Services\PermissionService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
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
        $taskGroups = $request->has('archived') ? $project->taskGroups()->withArchived()->get() : $groups;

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

    public function options(Request $request, Project $project): JsonResponse
    {
        $this->authorize('viewAny', [Task::class, $project]);

        $tasks = $project->tasks()->visibleTo($request->user())->searchByQueryString()
            ->withoutGlobalScope('ordered')->latest('id')->limit(40)->get(['id', 'number', 'name']);

        return response()->json($tasks->map(fn ($task) => [
            'value' => (string) $task->id, 'label' => "#{$task->number} · {$task->name}",
        ]));
    }

    public function template(Project $project, Task $task): JsonResponse
    {
        $this->authorize('viewAny', [Task::class, $project]);
        $this->authorize('create', [Task::class, $project]);

        return response()->json((new CreateTask)->template($project, $task));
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
            ->boardOrder();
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

    public function recurrence(Request $request, Project $project, Task $task): JsonResponse
    {
        $this->authorize('update', [$task, $project]);
        $this->authorize('create', [Task::class, $project]);

        $data = $request->validate(TaskRecurrence::rules());
        abort_unless(array_key_exists('recurrence', $data), 422);
        TaskRecurrence::schedule($task, $data['recurrence']);
        TaskUpdated::dispatch($task, 'recurrence');

        return response()->json(['recurrence' => $task->recurrence]);
    }

    public function reorder(Request $request, Project $project): JsonResponse
    {
        $this->authorize('reorder', [Task::class, $project]);

        $groupId = $request->integer('group_id', strict: true);
        $ids = $this->orderIds($request);
        $taskIds = DB::transaction(function () use ($project, $groupId, $ids) {
            $project->taskGroups()->lockForUpdate()->findOrFail($groupId);

            return $this->saveGroupOrder($project, $groupId, $ids);
        });
        $taskId = $request->integer('task_id');
        TaskOrderChanged::dispatch($project->id, $groupId, $taskIds, in_array($taskId, $taskIds, true) ? $taskId : 0);

        return response()->json(['stale' => count($ids) !== count($taskIds)]);
    }

    public function move(Request $request, Project $project): JsonResponse
    {
        $this->authorize('reorder', [Task::class, $project]);

        $from = $request->integer('from_group_id', strict: true);
        $to = $request->integer('to_group_id', strict: true);
        $ids = $this->orderIds($request);
        $taskId = $request->integer('task_id', count($ids) === 1 ? $ids[0] : 0);

        $taskIds = DB::transaction(function () use ($project, $from, $to, $ids, $taskId) {
            $groups = $project->taskGroups()->whereKey([$from, $to])->lockForUpdate()->get();
            abort_unless($groups->count() === 2, 404);
            abort_unless(in_array($taskId, $ids, true), 422);

            // Only the dragged card changes columns. The other IDs describe a possibly stale order.
            $task = $project->tasks()->visibleTo(auth()->user())->lockForUpdate()->findOrFail($taskId);
            abort_unless($task->group_id === $from, 409, 'The task has already moved.');
            $task->update(['group_id' => $to]);

            return $this->saveGroupOrder($project, $to, $ids);
        });

        TaskGroupChanged::dispatch($project->id, $from, $to, $taskIds, $taskId);

        return response()->json(['stale' => count($ids) !== count($taskIds)]);
    }

    private function orderIds(Request $request): array
    {
        $data = $request->validate([
            'ids' => ['present', 'array', 'list'],
            'ids.*' => ['integer', 'distinct'],
            'task_id' => ['sometimes', 'integer'],
        ]);

        return array_map('intval', $data['ids']);
    }

    private function saveGroupOrder(Project $project, int $groupId, array $ids): array
    {
        $current = $project->tasks()->visibleTo(auth()->user())->where('group_id', $groupId)
            ->whereKey($ids)->lockForUpdate()->pluck('id')->all();
        $order = array_values(array_intersect($ids, $current));
        if ($order !== []) {
            Task::saveTaskOrder($project, $order);
        }

        return $order;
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

        if (! $task->taskGroup()->exists()) {
            return redirect()->back()->warning('Task still archived', 'Restore its task group first.');
        }

        $task->unArchive();
        TaskRestored::dispatch($task);

        return redirect()->back()->success('Task restored', 'The restoring of the Task was completed successfully.');
    }
}
