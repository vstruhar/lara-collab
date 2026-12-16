<?php

namespace App\Mcp;

use App\Models\Task;

final class TaskData
{
    public const RELATIONS = ['taskGroup:id,name', 'assignedToUser:id,name', 'priority:id,label', 'labels:id,name'];

    public static function version(Task $task): string
    {
        return hash('sha256', json_encode([
            $task->getRawOriginal(),
            $task->labels->pluck('id')->sort()->values(),
        ], JSON_THROW_ON_ERROR));
    }

    public static function summary(Task $task): array
    {
        return [
            'task_id' => $task->id, 'project_id' => $task->project_id, 'number' => $task->number,
            'name' => $task->name, 'group' => $task->taskGroup?->only('id', 'name'),
            'assignee' => $task->assignedToUser?->only('id', 'name'),
            'priority' => $task->priority?->only('id', 'label'),
            'labels' => $task->labels->map->only('id', 'name'),
            'due_on' => $task->due_on?->toDateString(), 'completed_at' => $task->completed_at,
            'url' => route('projects.tasks.open', [$task->project_id, $task->id]),
            'version' => self::version($task),
        ];
    }
}
