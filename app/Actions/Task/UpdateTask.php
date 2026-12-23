<?php

namespace App\Actions\Task;

use App\Enums\PricingType;
use App\Events\Task\TaskUpdated;
use App\Events\Task\TaskVisibilityChanged;
use App\Models\Task;

class UpdateTask
{
    public function update(Task $task, array $data): array
    {
        $updateField = key($data);

        if ($updateField === 'pricing_type' && $data['pricing_type'] === PricingType::HOURLY->value) {
            $task->update([
                'pricing_type' => PricingType::HOURLY,
                'fixed_price' => null,
            ]);
        }

        if ($updateField === 'fixed_price' && isset($data['fixed_price'])) {
            $data['fixed_price'] = (int) $data['fixed_price'];
        }

        if (! in_array($updateField, ['subscribed_users', 'labels'])) {
            if (isset($data['group_id']) && (int) $data['group_id'] !== $task->group_id) {
                $task->ordered_at = now();
                $task->order_column = 0;
            }
            $task->update($data);
        }

        if ($updateField === 'subscribed_users') {
            $task->auditSync('subscribedUsers', $data['subscribed_users']);
        }

        if ($updateField === 'labels') {
            $task->auditSync('labels', $data['labels']);
        }

        $event = new TaskUpdated($task, $updateField);
        event($event);

        if ($updateField === 'hidden_from_clients') {
            TaskVisibilityChanged::dispatch($task);
        }

        return ['value' => $event->value, 'relatedData' => $event->relatedData];
    }
}
