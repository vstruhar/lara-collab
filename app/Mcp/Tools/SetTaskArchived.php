<?php

namespace App\Mcp\Tools;

use App\Events\Task\TaskDeleted;
use App\Events\Task\TaskRestored;
use App\Models\Project;
use App\Models\Task;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;
use Laravel\Mcp\Request;
use Laravel\Mcp\Server\Tools\Annotations\IsDestructive;

#[IsDestructive]
class SetTaskArchived extends WriteTool
{
    protected const bool WITH_ARCHIVED = true;

    protected string $description = 'Archive a task or restore it with archived=false. Use search_tasks with archived=true to find archived tasks.';

    public function schema(JsonSchema $schema): array
    {
        return parent::schema($schema) + ['archived' => $schema->boolean()->required()];
    }

    protected function authorizeWrite(Project $project, ?Task $task, Request $request): void
    {
        $request->validate(['archived' => 'required|boolean']);
        Gate::authorize($request->get('archived') ? 'delete' : 'restore', [$task, $project]);
    }

    protected function write(Request $request, Project $project, ?Task $task): array
    {
        $archive = (bool) $request->get('archived');
        if ($archive && ! $task->isArchived()) {
            $task->archive();
            TaskDeleted::dispatch($task);
        } elseif (! $archive && $task->isArchived()) {
            if (! $task->taskGroup()->exists()) {
                throw ValidationException::withMessages(['archived' => 'Restore the task group first.']);
            }
            $task->unArchive();
            TaskRestored::dispatch($task);
        }

        return ['task_id' => $task->id];
    }
}
