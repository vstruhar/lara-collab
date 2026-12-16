<?php

namespace App\Actions\Task;

use App\Events\Task\CommentCreated;
use App\Models\Comment;
use App\Models\Task;

class CreateComment
{
    public function create(Task $task, string $content): Comment
    {
        $comment = $task->comments()->create(['content' => $content, 'user_id' => auth()->id()]);
        CommentCreated::dispatch($comment);

        return $comment;
    }
}
