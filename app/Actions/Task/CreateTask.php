<?php

namespace App\Actions\Task;

use App\Enums\PricingType;
use App\Events\Task\AttachmentsUploaded;
use App\Events\Task\TaskCreated;
use App\Models\Project;
use App\Models\Task;
use App\Models\TaskRecurrence;
use App\Services\PermissionService;
use App\Services\TaskAttachmentService;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class CreateTask
{
    public function template(Project $project, Task $task): array
    {
        $people = PermissionService::subtaskAssigneeIds($project, $task->hidden_from_clients);
        $assignee = fn ($id) => $people->containsStrict($id) ? $id : null;

        return $task->only(['name', 'description', 'group_id', 'estimation', 'hidden_from_clients', 'billable']) + [
            'pricing_type' => $task->pricing_type->value,
            'fixed_price' => $task->fixed_price === null ? null : $task->fixed_price / 100,
            'assigned_to_user_id' => $assignee($task->assigned_to_user_id),
            'priority_id' => $task->priority?->id,
            'labels' => $task->labels->modelKeys(),
            'subtasks' => auth()->user()->can('edit task') ? $task->subtasks->map(fn ($item) => [
                'name' => $item->name,
                'assigned_to_user_id' => $assignee($item->assigned_to_user_id),
            ])->all() : [],
        ];
    }

    public function create(Project $project, array $data): Task
    {
        return DB::transaction(function () use ($project, $data) {
            if (isset($data['pricing_type']) && $data['pricing_type'] === PricingType::HOURLY->value) {
                $data['fixed_price'] = null;
            } elseif (isset($data['fixed_price']) && isset($data['pricing_type']) && $data['pricing_type'] === PricingType::FIXED->value) {
                $data['fixed_price'] = (int) round($data['fixed_price'] * 100);
            }

            // Scheduled and interactive creates share the same per-project task numbers.
            Project::withArchived()->lockForUpdate()->findOrFail($project->id);
            $priorityId = $data['priority_id'] ?? null;

            $task = $project->tasks()->create([
                'group_id' => $data['group_id'],
                'created_by_user_id' => auth()->id(),
                'assigned_to_user_id' => $data['assigned_to_user_id'] ?? null,
                'name' => $data['name'],
                'number' => $project->tasks()->withArchived()->count() + 1,
                'description' => $data['description'] ?? null,
                'due_on' => $data['due_on'] ?? null,
                'estimation' => $data['estimation'] ?? null,
                'priority_id' => $priorityId === '' ? null : $priorityId,
                'pricing_type' => $data['pricing_type'],
                'fixed_price' => $data['fixed_price'],
                'hidden_from_clients' => $data['hidden_from_clients'],
                'billable' => $data['billable'],
                'completed_at' => null,
            ]);

            foreach ($data['subtasks'] ?? [] as $index => $item) {
                $task->addSubtask([
                    'name' => $item['name'],
                    'assigned_to_user_id' => $item['assigned_to_user_id'] ?? null,
                    'completed_at' => ! empty($item['completed']) ? now() : null,
                    'order_column' => $index + 1,
                ]);
            }

            $task->subscribedUsers()->attach($data['subscribed_users'] ?? []);

            $task->labels()->attach($data['labels'] ?? []);

            if (! empty($data['attachments'])) {
                $this->uploadAttachments($task, $data['attachments'], false);
            }

            if (! empty($data['recurrence'])) {
                TaskRecurrence::schedule($task, $data['recurrence']);
            }

            TaskCreated::dispatch($task);

            return $task;
        });
    }

    public function uploadAttachments(Task $task, array $items, $dispatchEvent = true): Collection
    {
        $storage = new TaskAttachmentService;

        $rows = collect($items)
            ->map(fn (UploadedFile $item) => $storage->storeUploadedFile($task, $item));

        $attachments = $task->attachments()->createMany($rows);

        $task->activities()->create([
            'project_id' => $task->project_id,
            'user_id' => auth()->id(),
            'title' => ($attachments->count() > 1 ? 'Attachments where' : 'Attachment was').' uploaded',
            'subtitle' => "to \"{$task->name}\" by ".auth()->user()->name,
        ]);

        if ($dispatchEvent) {
            AttachmentsUploaded::dispatch($task, $attachments);
        }

        return $attachments;
    }
}
