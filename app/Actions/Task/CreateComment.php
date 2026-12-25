<?php

namespace App\Actions\Task;

use App\Events\Task\CommentCreated;
use App\Models\Comment;
use App\Models\Task;

class CreateComment
{
    public function create(Task $task, string $content, bool $internal = false): Comment
    {
        abort_if($internal && ! Comment::canViewInternal(auth()->user()), 403);

        $comment = $task->comments()->create(['content' => $content, 'user_id' => auth()->id(), 'internal' => $internal]);
        CommentCreated::dispatch($comment);

        return $comment;
    }
}
