<?php

namespace App\Mcp\Tools;

use App\Actions\Task\CreateComment;
use App\Actions\Task\UpdateTask;
use App\Models\Comment;
use App\Models\Project;
use App\Models\Task;
use App\Services\RichTextSanitizer;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;
use Laravel\Mcp\Request;

abstract class WorkflowTool extends WriteTool
{
    protected const bool REVIEW = false;

    protected function authorizeWrite(Project $project, ?Task $task, Request $request): void
    {
        Gate::authorize('update', [$task, $project]);
        if (static::REVIEW) {
            Gate::authorize('create', [Comment::class, $project]);
        }
    }

    protected function write(Request $request, Project $project, ?Task $task): array
    {
        if ($task->completed_at) {
            throw ValidationException::withMessages(['task_id' => 'This task is already complete.']);
        }
        $result = ['task_id' => $task->id];
        $destination = static::REVIEW ? $project->mcp_review_group_id : $project->mcp_work_group_id;
        $group = $destination ? $project->taskGroups()->lockForUpdate()->find($destination) : null;
        if (static::REVIEW) {
            $request->validate(['summary' => 'required|string|min:8|max:'.RichTextSanitizer::MAX_LENGTH]);
            $summary = $this->clean($request->get('summary'), 'summary');
            $result['comment_id'] = (new CreateComment)->create($task, $summary)->id;
            $task->recordChange('review_submitted', 'comment', null, "submitted comment #{$result['comment_id']} for review.");
        }
        if (! $group) {
            $stage = static::REVIEW ? 'review' : 'work';

            return $result + ['move' => 'skipped', 'warning' => "Configure the $stage column in project settings. Continue without moving this task."];
        }
        if ($task->group_id == $group->id) {
            return $result + ['move' => 'already_in_column'];
        }

        (new UpdateTask)->update($task, ['group_id' => $group->id]);

        return $result + ['move' => 'moved'];
    }
}
