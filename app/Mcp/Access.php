<?php

namespace App\Mcp;

use App\Models\Attachment;
use App\Models\Project;
use App\Models\Task;
use Illuminate\Support\Facades\Gate;

final class Access
{
    public static function project(int $id): Project
    {
        $project = Project::visibleTo(auth()->user())->findOrFail($id);
        Gate::authorize('view', $project);
        Gate::authorize('viewAny', [Task::class, $project]);

        return $project;
    }

    public static function task(Project $project, int $id, bool $lock = false, bool $withArchived = false): Task
    {
        return $project->tasks()->visibleTo(auth()->user())
            ->when($withArchived, fn ($query) => $query->withArchived())
            ->when($lock, fn ($query) => $query->lockForUpdate())->findOrFail($id);
    }

    public static function attachment(int $projectId, int $taskId, int $attachmentId): Attachment
    {
        $project = self::project($projectId);
        Gate::authorize('viewAny', [Attachment::class, $project]);

        return self::task($project, $taskId, withArchived: true)->attachments()->findOrFail($attachmentId);
    }
}
