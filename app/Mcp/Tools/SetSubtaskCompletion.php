<?php

namespace App\Mcp\Tools;

use App\Models\Project;
use App\Models\Task;
use App\Services\SubtaskService;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\Support\Facades\Gate;
use Laravel\Mcp\Request;

class SetSubtaskCompletion extends WriteTool
{
    protected string $description = 'Set completed to true to finish a subtask or false to reopen it. Parent task status stays unchanged.';

    public function schema(JsonSchema $schema): array
    {
        return parent::schema($schema) + [
            'subtask_id' => $schema->integer()->required(),
            'completed' => $schema->boolean()->required(),
        ];
    }

    protected function authorizeWrite(Project $project, ?Task $task, Request $request): void
    {
        Gate::authorize('complete', [Task::class, $project]);
    }

    protected function write(Request $request, Project $project, ?Task $task): array
    {
        $subtask = $task->subtasks->findOrFail($request->get('subtask_id'));
        SubtaskService::complete($task, $subtask, $request->all());

        return ['task_id' => $task->id, 'subtask_id' => $subtask->id];
    }
}
