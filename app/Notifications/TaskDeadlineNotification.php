<?php

namespace App\Notifications;

use App\Models\Task;
use Illuminate\Notifications\Notification;

class TaskDeadlineNotification extends Notification
{
    public function __construct(private Task $task, private bool $overdue) {}

    public function via(object $notifiable): array
    {
        return ['database', 'broadcast'];
    }

    public function toArray(object $notifiable): array
    {
        $task = $this->task;
        $status = $this->overdue ? 'Overdue' : 'Due tomorrow';

        return [
            'task_id' => $task->id,
            'due_on' => $task->due_on->toDateString(),
            'title' => "{$status} · #{$task->number} {$task->name}",
            'subtitle' => $task->project->name.' · '.$task->due_on->format('M j, Y'),
            'link' => route('projects.tasks.open', [$task->project_id, $task->id]),
        ];
    }
}
