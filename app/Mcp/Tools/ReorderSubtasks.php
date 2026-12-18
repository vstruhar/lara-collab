<?php

namespace App\Mcp\Tools;

use App\Models\Project;
use App\Models\Task;
use App\Services\SubtaskService;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\Support\Facades\Gate;
use Laravel\Mcp\Request;

class ReorderSubtasks extends WriteTool
{
    protected string $description = 'Reorder subtasks within one task. Supply every subtask ID from get_task exactly once, in the desired order.';

    public function schema(JsonSchema $schema): array
    {
        return parent::schema($schema) + ['ids' => $schema->array()->items($schema->integer())->required()];
    }

    protected function authorizeWrite(Project $project, ?Task $task, Request $request): void
    {
        Gate::authorize('reorder', [Task::class, $project]);
    }

    protected function write(Request $request, Project $project, ?Task $task): array
    {
        SubtaskService::reorder($task, $request->all());

        return ['task_id' => $task->id];
    }
}
