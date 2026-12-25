<?php

namespace App\Http\Controllers\Task;

use App\Actions\Task\UpdateTask;
use App\Events\Task\TaskDeleted;
use App\Events\Task\TaskUpdated;
use App\Http\Controllers\Controller;
use App\Models\Label;
use App\Models\Project;
use App\Models\Task;
use App\Services\PermissionService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class BulkTaskController extends Controller
{
    public function __invoke(Request $request, Project $project, UpdateTask $update): RedirectResponse
    {
        $this->authorize('viewAny', [Task::class, $project]);
        $input = $request->validate([
            'ids' => ['required', 'array', 'list', 'max:100'],
            'ids.*' => ['required', 'integer', 'distinct'],
            'action' => ['required', 'in:assign,move,label,complete,archive'],
            'value' => ['required_if:action,assign,move,label', 'nullable', 'integer', 'min:1'],
        ]);
        $action = $input['action'];
        $value = $request->integer('value');
        DB::transaction(function () use ($input, $action, $value, $project, $update) {
            $tasks = $project->tasks()->visibleTo(auth()->user())->whereKey($input['ids'])
                ->withoutGlobalScope('ordered')->orderBy('id')->lockForUpdate()->get();
            if ($tasks->count() !== count($input['ids'])) {
                throw ValidationException::withMessages(['ids' => 'Some tasks are no longer available. Refresh the board.']);
            }

            foreach ($tasks as $task) {
                match ($action) {
                    'archive' => $this->authorize('delete', [$task, $project]),
                    'complete' => $this->authorize('complete', [Task::class, $project]),
                    'move' => $this->authorize('reorder', [Task::class, $project]),
                    default => $this->authorize('update', [$task, $project]),
                };
            }
            $valid = match ($action) {
                'assign' => PermissionService::subtaskAssigneeIds($project, $tasks->contains('hidden_from_clients', true))->containsStrict($value),
                'move' => $project->taskGroups()->whereKey($value)->lockForUpdate()->first() !== null,
                'label' => Label::whereKey($value)->exists(),
                default => true,
            };
            if (! $valid) {
                throw ValidationException::withMessages(['value' => 'Choose an available option for these tasks.']);
            }

            if ($action === 'label') {
                $tasks->load('labels:id');
            }
            foreach ($tasks as $task) {
                if ($action === 'archive') {
                    $task->archive();
                    TaskDeleted::dispatch($task);
                } elseif ($action === 'complete' && ! $task->completed_at) {
                    $update->update($task, ['completed_at' => now()]);
                } elseif ($action === 'label' && ! $task->labels->contains($value)) {
                    $task->auditSyncWithoutDetaching('labels', [$value]);
                    TaskUpdated::dispatch($task, 'labels');
                } elseif ($action === 'move' && $task->group_id !== $value) {
                    $update->update($task, ['group_id' => $value]);
                } elseif ($action === 'assign' && $task->assigned_to_user_id !== $value) {
                    $update->update($task, ['assigned_to_user_id' => $value]);
                }
            }
        });

        return redirect()->back()->success('Tasks updated', 'The selected tasks were processed.');
    }
}
