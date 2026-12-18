<?php

namespace App\Mcp\Tools;

use App\Events\Task\TaskUpdated;
use App\Models\Project;
use App\Models\Task;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\Support\Facades\Gate;
use Laravel\Mcp\Request;

class SetTaskCompletion extends WriteTool
{
    protected string $description = 'Complete or reopen a parent task on explicit request. Leaves subtasks unchanged.';

    public function schema(JsonSchema $schema): array
    {
        return parent::schema($schema) + ['completed' => $schema->boolean()->required()];
    }

    protected function authorizeWrite(Project $project, ?Task $task, Request $request): void
    {
        Gate::authorize('complete', [Task::class, $project]);
    }

    protected function write(Request $request, Project $project, ?Task $task): array
    {
        $request->validate(['completed' => 'required|boolean']);
        $completed = (bool) $request->get('completed');
        if ($completed !== (bool) $task->completed_at) {
            $task->update(['completed_at' => $completed ? now() : null]);
            TaskUpdated::dispatch($task, 'completed_at');
        }

        return ['task_id' => $task->id];
    }
}
