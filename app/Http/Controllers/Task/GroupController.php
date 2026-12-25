<?php

namespace App\Http\Controllers\Task;

use App\Events\DashboardUpdated;
use App\Events\TaskGroup\TaskGroupCreated;
use App\Events\TaskGroup\TaskGroupDeleted;
use App\Events\TaskGroup\TaskGroupOrderChanged;
use App\Events\TaskGroup\TaskGroupRestored;
use App\Events\TaskGroup\TaskGroupUpdated;
use App\Http\Controllers\Controller;
use App\Http\Requests\TaskGroup\StoreTaskGroupRequest;
use App\Http\Requests\TaskGroup\UpdateTaskGroupRequest;
use App\Models\Project;
use App\Models\Task;
use App\Models\TaskGroup;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class GroupController extends Controller
{
    public function store(StoreTaskGroupRequest $request, Project $project)
    {
        $this->authorize('create', [TaskGroup::class, $project]);

        $taskGroup = $project->taskGroups()->create($request->validated());

        TaskGroupCreated::dispatch($taskGroup);

        return redirect()->route('projects.tasks', $project)->success('Tasks group created', 'A new tasks group was successfully created.');
    }

    public function update(UpdateTaskGroupRequest $request, Project $project, TaskGroup $taskGroup)
    {
        $this->authorize('update', [$taskGroup, $project]);

        $taskGroup->update($request->validated());

        TaskGroupUpdated::dispatch($taskGroup);
        if ($taskGroup->wasChanged('name')) {
            DashboardUpdated::forProject($project->id);
        }

        return redirect()->route('projects.tasks', $project)->success('Tasks group updated', 'The tasks group was successfully updated.');
    }

    public function destroy(Project $project, TaskGroup $taskGroup)
    {
        $this->authorize('delete', [$taskGroup, $project]);

        if ($taskGroup->tasks->isNotEmpty()) {
            return redirect()->route('projects.tasks', $project)->warning('Action stopped', 'You cannot archive a task group that still contains tasks.');
        }

        $taskGroup->archive();

        TaskGroupDeleted::dispatch($taskGroup->id, $project->id);

        return redirect()->route('projects.tasks', $project)->success('Tasks group archived', 'The tasks group was successfully archived.');
    }

    public function restore(Project $project, int $taskGroupId)
    {
        $taskGroup = $project->taskGroups()->withArchived()->findOrFail($taskGroupId);

        $this->authorize('restore', [$taskGroup, $project]);

        $taskGroup->unArchive();

        $tasks = $taskGroup->tasks()
            ->whereBelongsTo($project)
            ->withDefault()
            ->get();

        TaskGroupRestored::dispatch(
            $taskGroup,
            $tasks->reject(fn (Task $task) => $task->hidden_from_clients)->values()->all(),
        );

        TaskGroupRestored::dispatch(
            $taskGroup,
            $tasks->values()->all(),
            true,
        );

        return redirect()->back()->success('Tasks group restored', 'The restoring of the tasks group was completed successfully.');
    }

    public function reorder(Request $request, Project $project)
    {
        $this->authorize('reorder', [TaskGroup::class, $project]);

        $validated = $request->validate([
            'ids' => ['present', 'array', 'list'],
            'ids.*' => ['bail', 'required', 'integer', 'distinct', Rule::exists('task_groups', 'id')
                ->where('project_id', $project->id)
                ->whereNull('archived_at')],
        ]);

        TaskGroup::setNewOrder($validated['ids'], modifyQuery: fn ($query) => $query->whereBelongsTo($project));

        TaskGroupOrderChanged::dispatch($project->id, $validated['ids']);

        return response()->json();
    }
}
