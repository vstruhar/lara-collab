<?php

namespace App\Console\Commands;

use App\Models\Project;
use App\Models\Task;
use App\Notifications\TaskDeadlineNotification;
use Illuminate\Console\Command;

class RemindTaskAssignees extends Command
{
    protected $signature = 'tasks:remind';

    protected $description = 'Notify assignees the day before and the day after a deadline';

    public function handle(): void
    {
        $today = today();
        Task::withoutGlobalScope('ordered')
            ->whereNull('completed_at')
            ->whereNotNull('assigned_to_user_id')
            ->whereIn('due_on', [$today->copy()->subDay()->toDateString(), $today->copy()->addDay()->toDateString()])
            ->with(['assignedToUser.roles', 'project:id,name'])
            ->eachById(function (Task $task) use ($today) {
                $user = $task->assignedToUser;
                if (! $user || ! $task->project || ! $user->can('view tasks') || $task->isHiddenFrom($user)
                    || ! Project::visibleTo($user)->whereKey($task->project_id)->exists()) {
                    return;
                }

                $sent = $user->notifications()
                    ->where('type', TaskDeadlineNotification::class)
                    ->where('created_at', '>=', $today)
                    ->where('data->task_id', $task->id)
                    ->where('data->due_on', $task->due_on->toDateString())
                    ->exists();

                if (! $sent) {
                    $user->notify(new TaskDeadlineNotification($task, $task->due_on->isBefore($today)));
                }
            });
    }
}
