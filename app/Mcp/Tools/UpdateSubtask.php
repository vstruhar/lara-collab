<?php

namespace App\Mcp\Tools;

use App\Models\Project;
use App\Models\Task;
use App\Services\SubtaskService;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\Support\Facades\Gate;
use Laravel\Mcp\Request;

class UpdateSubtask extends WriteTool
{
    protected string $description = 'Rename a subtask or change its assignee. Omit unchanged fields. Pass null to unassign. Use set_subtask_completion for status.';

    public function schema(JsonSchema $schema): array
    {
        return parent::schema($schema) + [
            'subtask_id' => $schema->integer()->required(),
            'name' => $schema->string(),
            'assigned_to_user_id' => $schema->integer()->nullable(),
        ];
    }

    protected function authorizeWrite(Project $project, ?Task $task, Request $request): void
    {
        Gate::authorize('update', [$task, $project]);
    }

    protected function write(Request $request, Project $project, ?Task $task): array
    {
        $subtask = $task->subtasks->findOrFail($request->get('subtask_id'));
        SubtaskService::save($project, $task, $request->all(), $subtask);

        return ['task_id' => $task->id, 'subtask_id' => $subtask->id];
    }
}
