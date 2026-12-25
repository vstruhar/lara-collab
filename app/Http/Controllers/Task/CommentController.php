<?php

namespace App\Http\Controllers\Task;

use App\Actions\Task\CreateComment;
use App\Http\Controllers\Controller;
use App\Http\Requests\Comment\StoreCommentRequest;
use App\Models\Comment;
use App\Models\Project;
use App\Models\Task;

class CommentController extends Controller
{
    public function index(Project $project, Task $task)
    {
        $this->authorize('viewAny', [Comment::class, $project]);

        return response()->json(
            $task->comments()->visibleTo(auth()->user())->with(['user:id,name,avatar,job_title'])->latest()->get(),
        );
    }

    public function store(StoreCommentRequest $request, Project $project, Task $task)
    {
        $this->authorize('create', [Comment::class, $project]);

        $comment = (new CreateComment)->create($task, $request->validated('content'), $request->boolean('internal'));

        return response()->json(['comment' => $comment->unsetRelation('task')->load(['user:id,name,avatar,job_title'])]);
    }
}
