<?php

namespace App\Mcp\Tools;

use App\Events\Task\AttachmentDeleted;
use App\Models\Project;
use App\Models\Task;
use App\Services\TaskAttachmentService;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Laravel\Mcp\Request;
use Laravel\Mcp\Server\Tools\Annotations\IsDestructive;

#[IsDestructive]
class DeleteAttachment extends WriteTool
{
    protected string $description = 'Permanently delete one attachment by ID on explicit request.';

    public function schema(JsonSchema $schema): array
    {
        return parent::schema($schema) + ['attachment_id' => $schema->integer()->required()];
    }

    protected function authorizeWrite(Project $project, ?Task $task, Request $request): void
    {
        Gate::authorize('update', [$task, $project]);
    }

    protected function write(Request $request, Project $project, ?Task $task): array
    {
        $file = $task->attachments()->lockForUpdate()->findOrFail($request->get('attachment_id'));
        Gate::authorize('delete', [$file, $project]);
        $file->delete();
        DB::afterCommit(fn () => app(TaskAttachmentService::class)->delete($file));
        AttachmentDeleted::dispatch($task, $file->id);
        $task->recordChange('attachment_deleted', 'attachment', null, "deleted attachment #{$file->id} ({$file->name}).");

        return ['task_id' => $task->id, 'attachment_id' => $file->id];
    }
}
