<?php

namespace App\Mcp\Tools;

use App\Events\Task\TaskGroupChanged;
use App\Events\Task\TaskOrderChanged;
use App\Models\Project;
use App\Models\Task;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;
use Laravel\Mcp\Request;

class MoveTask extends WriteTool
{
    protected string $description = 'Move one task to a 1-based position in its current column or another active project column.';

    public function schema(JsonSchema $schema): array
    {
        return parent::schema($schema) + ['group_id' => $schema->integer(), 'position' => $schema->integer()->required()];
    }

    protected function authorizeWrite(Project $project, ?Task $task, Request $request): void
    {
        Gate::authorize('reorder', [Task::class, $project]);
    }

    protected function write(Request $request, Project $project, ?Task $task): array
    {
        $request->validate(['group_id' => 'sometimes|integer|min:1', 'position' => 'required|integer|min:1']);
        $from = $task->group_id;
        $to = $project->taskGroups()->lockForUpdate()->findOrFail($request->get('group_id', $from))->id;
        $ids = $project->tasks()->visibleTo($request->user())->where('group_id', $to)
            ->boardOrder()->lockForUpdate()->pluck('id')->all();
        $position = (int) $request->get('position');
        $old = array_search($task->id, $ids, true);
        if ($old !== false) {
            array_splice($ids, $old, 1);
        }
        if ($position > count($ids) + 1) {
            throw ValidationException::withMessages(['position' => 'Position exceeds the column length.']);
        }
        array_splice($ids, $position - 1, 0, [$task->id]);
        if ($from != $to) {
            $task->update(['group_id' => $to]);
            TaskGroupChanged::dispatch($project->id, $from, $to, $ids, $task->id);
        } elseif ($old + 1 !== $position) {
            TaskOrderChanged::dispatch($project->id, $to, $ids, $task->id);
        } else {
            return ['task_id' => $task->id];
        }
        Task::saveTaskOrder($project, $ids);
        $task->recordChange('reordered', 'position', null, "moved the task to position $position.");

        return ['task_id' => $task->id];
    }
}
