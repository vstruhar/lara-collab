<?php

namespace App\Console\Commands;

use App\Actions\Task\CreateTask;
use App\Events\Task\TaskUpdated;
use App\Models\Project;
use App\Models\Task;
use App\Models\TaskRecurrence;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Throwable;

class RepeatTasks extends Command
{
    protected $signature = 'tasks:repeat';

    protected $description = 'Create due weekly and monthly task copies';

    public function handle(CreateTask $create): int
    {
        $previous = auth()->user();
        $failed = false;

        foreach (TaskRecurrence::where('next_on', '<=', today())->lazyById() as $schedule) {
            try {
                DB::transaction(function () use ($schedule, $create) {
                    $current = TaskRecurrence::where('next_on', '<=', today())->lockForUpdate()->find($schedule->task_id);
                    if (! $current) {
                        return;
                    }

                    $task = Task::lockForUpdate()->find($current->task_id);
                    $project = $task ? Project::lockForUpdate()->find($task->project_id) : null;
                    $user = User::find($current->user_id);
                    if (! $project || ! $user || $task->isHiddenFrom($user) ||
                        ! $user->can('viewAny', [Task::class, $project]) ||
                        ! $user->can('update', [$task, $project]) ||
                        ! $user->can('create', [Task::class, $project]) ||
                        ! $project->taskGroups()->whereKey($task->group_id)->exists()) {
                        return;
                    }

                    auth()->setUser($user);
                    $create->create($project, $create->template($project, $task) + [
                        'due_on' => $current->next_on,
                        'subscribed_users' => [$user->id],
                    ]);
                    $current->advance();
                    TaskUpdated::dispatch($task, 'recurrence');
                });
            } catch (Throwable $e) {
                report($e);
                $failed = true;
            } finally {
                $previous ? auth()->setUser($previous) : auth()->forgetGuards();
            }
        }

        return $failed ? self::FAILURE : self::SUCCESS;
    }
}
