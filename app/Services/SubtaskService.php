<?php

namespace App\Services;

use App\Events\DashboardUpdated;
use App\Events\Task\TaskUpdated;
use App\Models\Project;
use App\Models\Subtask;
use App\Models\Task;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class SubtaskService
{
    public static function draftRules(Project $project, bool $hiddenFromClients): array
    {
        $user = auth()->user();

        return [
            'subtasks' => ['array', 'list', Rule::prohibitedIf(! $user->can('edit task'))],
            'subtasks.*' => ['array:name,assigned_to_user_id,completed'],
            'subtasks.*.name' => ['required', 'string', 'max:255'],
            'subtasks.*.assigned_to_user_id' => ['nullable', 'integer', Rule::in(
                PermissionService::subtaskAssigneeIds($project, $hiddenFromClients)
            )],
            'subtasks.*.completed' => ['boolean', Rule::prohibitedIf(! $user->can('complete task'))],
        ];
    }

    public static function save(Project $project, Task $task, array $input, ?Subtask $subtask = null): Subtask
    {
        $data = Validator::validate($input, [
            'name' => $subtask ? 'sometimes|required|string|max:255' : 'required|string|max:255',
            'assigned_to_user_id' => ['nullable', 'integer', Rule::in(
                PermissionService::subtaskAssigneeIds($project, $task->hidden_from_clients)
            )],
        ]);
        if (! $data) {
            throw ValidationException::withMessages(['fields' => 'Supply a name or assigned_to_user_id.']);
        }

        if ($subtask) {
            $subtask = self::update($task, $subtask, $data);
        } else {
            $subtask = DB::transaction(function () use ($task, $data) {
                Task::whereKey($task)->lockForUpdate()->firstOrFail();

                return $task->addSubtask($data + ['order_column' => $task->subtasks()->max('order_column') + 1]);
            });
        }

        DashboardUpdated::forTask($task);
        TaskUpdated::dispatch($task, 'subtasks');

        return $subtask;
    }

    public static function complete(Task $task, Subtask $subtask, array $input): void
    {
        $data = Validator::validate($input, ['completed' => 'required|boolean']);
        self::update($task, $subtask, ['completed_at' => $data['completed'] ? now() : null]);
        DashboardUpdated::forTask($task);
        TaskUpdated::dispatch($task, 'subtasks');
    }

    private static function update(Task $task, Subtask $subtask, array $data): Subtask
    {
        return DB::transaction(function () use ($task, $subtask, $data) {
            $item = $task->subtasks()->lockForUpdate()->findOrFail($subtask->id);
            $before = $item->historyValues();
            $event = 'subtask_updated';
            if (array_key_exists('completed_at', $data)) {
                if ($before['completed'] === ($data['completed_at'] !== null)) {
                    return $item;
                }
                $event = $data['completed_at'] ? 'subtask_completed' : 'subtask_reopened';
            }
            $item->update($data);
            $task->recordChange($event, 'subtask', $before, $item->historyValues());

            return $item;
        });
    }

    public static function delete(Task $task, Subtask $subtask): void
    {
        DB::transaction(function () use ($task, $subtask) {
            $item = $task->subtasks()->lockForUpdate()->findOrFail($subtask->id);
            $item->delete();
            $task->recordChange('subtask_deleted', 'subtask', $item->historyValues(), null);
        });
        DashboardUpdated::forTask($task);
        TaskUpdated::dispatch($task, 'subtasks');
    }

    public static function reorder(Task $task, array $input): void
    {
        $ids = Validator::validate($input, [
            'ids' => ['required', 'array', 'list'],
            'ids.*' => ['required', 'integer', 'distinct'],
        ])['ids'];

        DB::transaction(function () use ($task, $ids) {
            Task::whereKey($task)->lockForUpdate()->firstOrFail();
            $current = $task->subtasks()->lockForUpdate()->pluck('id');
            if ($current->count() !== count($ids) || $current->diff($ids)->isNotEmpty()) {
                throw ValidationException::withMessages(['ids' => 'The list changed. Refresh and try again.']);
            }

            foreach ($ids as $index => $id) {
                $task->subtasks()->whereKey($id)->update(['order_column' => $index + 1]);
            }
            $task->recordChange('subtasks_reordered', 'subtask_order', $current->all(), array_map('intval', $ids));
        });

        TaskUpdated::dispatch($task, 'subtasks');
    }
}
