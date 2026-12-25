<?php

namespace App\Events;

use App\Models\Task;
use App\Services\PermissionService;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Contracts\Broadcasting\ShouldRescue;
use Illuminate\Contracts\Events\ShouldDispatchAfterCommit;
use Illuminate\Foundation\Events\Dispatchable;

class DashboardUpdated implements ShouldBroadcast, ShouldDispatchAfterCommit, ShouldRescue
{
    use Dispatchable, InteractsWithSockets;

    public function __construct(private array $userIds)
    {
        $this->dontBroadcastToCurrentUser();
    }

    public static function forProject(int $projectId, array $previousViewers = []): void
    {
        $viewers = PermissionService::projectViewers($projectId)->pluck('id');
        self::dispatch($viewers->merge($previousViewers)->unique()->values()->all());
    }

    public static function forTask(Task $task, bool $assigneesOnly = false): void
    {
        $viewers = PermissionService::projectViewers($task->project_id);

        if ($task->hidden_from_clients) {
            $viewers->withoutRole('client');
        }

        if ($assigneesOnly) {
            $assignees = array_filter([
                $task->assigned_to_user_id,
                $task->getOriginal('assigned_to_user_id'),
                ...$task->subtasks()->whereNull('completed_at')->pluck('assigned_to_user_id'),
            ]);
            if (! $assignees) {
                return;
            }

            $viewers->whereKey($assignees);
        }

        $ids = $viewers->pluck('id')->all();
        self::dispatchIf($ids !== [], $ids);
    }

    public function broadcastOn(): array
    {
        return array_map(fn ($id) => new PrivateChannel("App.Models.User.{$id}"), $this->userIds);
    }
}
