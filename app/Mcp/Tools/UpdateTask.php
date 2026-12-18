<?php

namespace App\Mcp\Tools;

use App\Actions\Task\UpdateTask as Update;
use App\Models\Project;
use App\Models\Task;
use Illuminate\Support\Facades\Gate;
use Laravel\Mcp\Request;

class UpdateTask extends TaskEdit
{
    protected string $description = 'Only on explicit request, edit the supplied fields, assign or schedule a task. Null clears an optional field. Read the latest version first.';

    protected function authorizeWrite(Project $project, ?Task $task, Request $request): void
    {
        Gate::authorize('update', [$task, $project]);
    }

    protected function write(Request $request, Project $project, ?Task $task): array
    {
        $fields = $this->fields($request, $project, $task);
        $action = new Update;
        foreach ($fields as $key => $value) {
            if ($key === 'group_id' && $value == $task->group_id) {
                continue;
            }
            // TaskUpdated loads relations for the broadcast. The next observer needs fresh values.
            $task->unsetRelations();
            $action->update($task, [$key => $value]);
        }

        return ['task_id' => $task->id, 'fields' => array_keys($fields)];
    }
}
