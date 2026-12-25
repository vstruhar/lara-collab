<?php

namespace App\Observers;

use App\Events\DashboardUpdated;
use App\Models\Comment;

class CommentObserver
{
    /**
     * Handle the Comment "created" event.
     */
    public function created(Comment $comment): void
    {
        $comment->activities()->create([
            'project_id' => $comment->task->project_id,
            'user_id' => auth()->id(),
            'title' => $comment->internal ? 'Internal comment' : 'New comment',
            'subtitle' => auth()->user()->name." left a comment on \"{$comment->task->name}\" task",
        ]);

        if (! $comment->internal) {
            DashboardUpdated::forTask($comment->task, assigneesOnly: true);
        } elseif (($assignee = $comment->task->assignedToUser()->first()) && ! $comment->isHiddenFrom($assignee)) {
            DashboardUpdated::dispatch([$assignee->id]);
        }
    }
}
