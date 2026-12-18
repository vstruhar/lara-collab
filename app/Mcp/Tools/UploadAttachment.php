<?php

namespace App\Mcp\Tools;

use App\Actions\Task\CreateTask;
use App\Models\Attachment;
use App\Models\Project;
use App\Models\Task;
use App\Services\TaskAttachmentService;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;
use Laravel\Mcp\Request;

class UploadAttachment extends WriteTool
{
    protected string $description = 'Attach one file up to 20 MiB using its filename and raw base64 content.';

    public function schema(JsonSchema $schema): array
    {
        return parent::schema($schema) + ['filename' => $schema->string()->required(), 'base64' => $schema->string()->required()];
    }

    protected function authorizeWrite(Project $project, ?Task $task, Request $request): void
    {
        Gate::authorize('viewAny', [Attachment::class, $project]);
    }

    protected function write(Request $request, Project $project, ?Task $task): array
    {
        $maxLength = 4 * ceil(TaskAttachmentService::MAX_KILOBYTES * 1024 / 3);
        $request->validate(['filename' => 'required|string|max:255', 'base64' => 'required|string|max:'.$maxLength]);
        $bytes = base64_decode($request->get('base64'), true);
        if ($bytes === false) {
            throw ValidationException::withMessages(['base64' => 'Invalid base64 file.']);
        }
        $temp = tmpfile();
        if (! $temp || fwrite($temp, $bytes) !== strlen($bytes)) {
            throw ValidationException::withMessages(['base64' => 'Could not stage file.']);
        }
        $upload = new UploadedFile(stream_get_meta_data($temp)['uri'], $request->get('filename'), test: true);
        Validator::validate(['file' => $upload], ['file' => ['required', TaskAttachmentService::rule()]]);
        $file = (new CreateTask)->uploadAttachments($task, [$upload])->sole();
        $task->recordChange('attachment_uploaded', 'attachment', null, "uploaded attachment #{$file->id} ({$file->name}).");

        return ['task_id' => $task->id, 'attachment_id' => $file->id];
    }
}
