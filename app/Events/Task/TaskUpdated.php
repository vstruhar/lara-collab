<?php

namespace App\Events\Task;

use App\Broadcasting\ProjectChannel;
use App\Models\Task;
use Illuminate\Broadcasting\Channel;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Contracts\Events\ShouldDispatchAfterCommit;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class TaskUpdated implements ShouldBroadcast, ShouldDispatchAfterCommit
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    private Task $task;

    public int $taskId;

    public string $property;

    public mixed $value;

    public mixed $relatedData = null;

    /**
     * Create a new event instance.
     */
    public function __construct(
        Task $task,
        string $updateField,
    ) {
        $this->task = $task->loadDefault();

        $this->taskId = $task->id;
        $this->property = $updateField;
        $attributes = $this->task->toArray();
        $this->value = $attributes[$updateField];
        $this->relatedData = match ($updateField) {
            'priority_id' => ['priority' => $attributes['priority']],
            'assigned_to_user_id' => ['assigned_to_user' => $attributes['assigned_to_user']],
            'pricing_type' => ['fixed_price' => $attributes['fixed_price']],
            default => null,
        };

        $this->dontBroadcastToCurrentUser();
    }

    /**
     * Get the channels the event should broadcast on.
     *
     * @return array<int, Channel>
     */
    public function broadcastOn(): array
    {
        return [
            ProjectChannel::forTask($this->task, $this->property === 'hidden_from_clients'),
        ];
    }
}
