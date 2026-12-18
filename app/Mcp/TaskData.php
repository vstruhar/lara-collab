<?php

namespace App\Mcp;

use App\Models\Task;

final class TaskData
{
    public const RELATIONS = ['subscribedUsers:id', 'taskGroup:id,name', 'assignedToUser:id,name', 'priority:id,label', 'labels:id,name', 'subtasks'];

    public static function version(Task $task): string
    {
        return hash('sha256', json_encode([
            $task->getRawOriginal(),
            $task->subscribedUsers->pluck('id')->sort()->values(),
            $task->labels->pluck('id')->sort()->values(),
            $task->subtasks->map->getRawOriginal(),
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
            'subtask_count' => $task->subtasks->count(),
            'completed_subtask_count' => $task->subtasks->whereNotNull('completed_at')->count(),
            'archived_at' => $task->archived_at, 'due_on' => $task->due_on?->toDateString(), 'completed_at' => $task->completed_at,
            'url' => route('projects.tasks.open', [$task->project_id, $task->id]),
            'version' => self::version($task),
        ];
    }

    public static function details(Task $task): array
    {
        $task->subtasks->load('assignedToUser:id,name');

        return self::summary($task) + [
            'estimation' => $task->estimation,
            'subscribed_users' => $task->subscribedUsers->pluck('id'),
            'subtasks' => $task->subtasks->map(fn ($item) => [
                'subtask_id' => $item->id, 'name' => $item->name,
                'assignee' => $item->assignedToUser?->only('id', 'name'),
                'completed' => $item->completed_at !== null, 'completed_at' => $item->completed_at,
            ]),
        ];
    }
}
