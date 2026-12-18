<?php

namespace App\Mcp\Tools;

use App\Actions\Task\CreateComment;
use App\Models\Comment;
use App\Models\Project;
use App\Models\Task;
use App\Services\RichTextSanitizer;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\Support\Facades\Gate;
use Laravel\Mcp\Request;

class AddComment extends WriteTool
{
    protected string $description = 'Post a requested reply or concise progress update. Subscribers may be notified and clients can read comments on visible tasks.';

    public function schema(JsonSchema $schema): array
    {
        $fields = parent::schema($schema);
        unset($fields['version']);

        return $fields + ['content' => $schema->string()->required()];
    }

    protected function authorizeWrite(Project $project, ?Task $task, Request $request): void
    {
        Gate::authorize('create', [Comment::class, $project]);
    }

    protected function write(Request $request, Project $project, ?Task $task): array
    {
        $request->validate(['content' => 'required|string|min:8|max:'.RichTextSanitizer::MAX_LENGTH]);
        $comment = (new CreateComment)->create($task, $this->clean($request->get('content'), 'content'));

        $task->recordChange('comment_added', 'comment', null, "added comment #{$comment->id}.");

        return ['task_id' => $task->id, 'comment_id' => $comment->id];
    }
}
