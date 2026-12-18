<?php

namespace App\Mcp\Tools;

use App\Models\Project;
use App\Models\Task;
use App\Services\SubtaskService;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\Support\Facades\Gate;
use Laravel\Mcp\Request;

class CreateSubtask extends WriteTool
{
    protected string $description = 'Append an open subtask to a task. Optionally assign a user from get_project who can see the task.';

    public function schema(JsonSchema $schema): array
    {
        return parent::schema($schema) + [
            'name' => $schema->string()->required(),
            'assigned_to_user_id' => $schema->integer()->nullable(),
        ];
    }

    protected function authorizeWrite(Project $project, ?Task $task, Request $request): void
    {
        Gate::authorize('update', [$task, $project]);
    }

    protected function write(Request $request, Project $project, ?Task $task): array
    {
        $subtask = SubtaskService::save($project, $task, $request->all());

        return ['task_id' => $task->id, 'subtask_id' => $subtask->id];
    }
}
