<?php

namespace App\Mcp\Tools;

use App\Events\Task\TimeLogCreated;
use App\Events\Task\TimeLogDeleted;
use App\Models\Project;
use App\Models\Task;
use App\Models\TimeLog;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;
use Laravel\Mcp\Request;
use Laravel\Mcp\Server\Tools\Annotations\IsDestructive;
use Symfony\Component\HttpKernel\Exception\HttpException;

#[IsDestructive]
class ManageTimeLog extends WriteTool
{
    protected string $description = 'Add minutes, start a timer, stop your timer or permanently delete your own time log. Use time_log_id for stop and delete.';

    public function schema(JsonSchema $schema): array
    {
        return parent::schema($schema) + [
            'action' => $schema->string()->enum(['add', 'start', 'stop', 'delete'])->required(),
            'minutes' => $schema->integer(),
            'time_log_id' => $schema->integer(),
        ];
    }

    protected function authorizeWrite(Project $project, ?Task $task, Request $request): void
    {
        $request->validate([
            'action' => 'required|in:add,start,stop,delete',
            'minutes' => 'required_if:action,add|prohibited_unless:action,add|integer|between:1,65535',
            'time_log_id' => 'required_if:action,stop,delete|prohibited_unless:action,stop,delete|integer|min:1',
        ]);
        if ($request->get('action') === 'delete') {
            Gate::authorize('delete time log');
        } else {
            Gate::authorize('create', [TimeLog::class, $project]);
        }
    }

    protected function write(Request $request, Project $project, ?Task $task): array
    {
        $action = $request->get('action');
        if ($action === 'add') {
            $log = $task->timeLogs()->create(['minutes' => $request->get('minutes'), 'user_id' => auth()->id()]);
            TimeLogCreated::dispatch($task, $log);
            $message = "logged {$log->minutes} minutes";
        } elseif ($action === 'start') {
            $log = TimeLog::startTimer($task);
            $message = $log->wasRecentlyCreated ? 'started a timer' : null;
        } else {
            $log = $task->timeLogs()->where('user_id', auth()->id())->lockForUpdate()->findOrFail($request->get('time_log_id'));
            if ($action === 'delete') {
                Gate::authorize('delete', [$log, $project]);
                $log->delete();
                TimeLogDeleted::dispatch($task, $log->id);
                $message = $log->minutes === null ? 'deleted a running timer' : "deleted a log of {$log->minutes} minutes";
            } else {
                $running = $log->timer_stop === null;
                try {
                    $log->stopTimer($task);
                } catch (HttpException $e) {
                    throw ValidationException::withMessages(['time_log_id' => $e->getMessage()]);
                }
                $message = $running ? "stopped a timer at {$log->minutes} minutes" : null;
            }
        }
        if ($message) {
            $task->recordChange('time_log_'.$action, 'time_log', null, "$message (#{$log->id}).");
        }

        return ['task_id' => $task->id, 'time_log_id' => $log->id];
    }
}
