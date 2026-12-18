<?php

namespace App\Mcp\Tools;

use App\Models\Project;
use App\Models\Task;
use App\Services\SubtaskService;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\Support\Facades\Gate;
use Laravel\Mcp\Request;
use Laravel\Mcp\Server\Tools\Annotations\IsDestructive;

#[IsDestructive]
class DeleteSubtask extends WriteTool
{
    protected string $description = 'Permanently delete one subtask by ID from get_task. Only use on explicit request.';

    public function schema(JsonSchema $schema): array
    {
        return parent::schema($schema) + ['subtask_id' => $schema->integer()->required()];
    }

    protected function authorizeWrite(Project $project, ?Task $task, Request $request): void
    {
        Gate::authorize('update', [$task, $project]);
    }

    protected function write(Request $request, Project $project, ?Task $task): array
    {
        $subtask = $task->subtasks->findOrFail($request->get('subtask_id'));
        SubtaskService::delete($task, $subtask);

        return ['task_id' => $task->id, 'subtask_id' => $subtask->id];
    }
}
