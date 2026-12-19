<?php

namespace App\Mcp\Tools;

use App\Mcp\Access;
use App\Models\Label;
use App\Models\TaskPriority;
use App\Services\PermissionService;
use Laravel\Mcp\Request;
use Laravel\Mcp\Server\Tools\Annotations\IsReadOnly;

#[IsReadOnly]
class GetProject extends ProjectTool
{
    protected string $description = 'Get a project overview, visible task counts by column, workflow, eligible assignees, priorities and labels.';

    protected function execute(Request $request): array
    {
        $project = Access::project($request->get('project_id'));
        $groups = $project->taskGroups()->select(['id', 'name'])->withCount([
            'tasks as open' => fn ($q) => $q->visibleTo($request->user())->whereNull('completed_at'),
            'tasks as completed' => fn ($q) => $q->visibleTo($request->user())->whereNotNull('completed_at'),
        ])->get();

        return [
            'id' => $project->id, 'name' => $project->name, 'description' => $project->description,
            'groups' => $groups,
            'work_group_id' => $groups->find($project->mcp_work_group_id)?->id,
            'review_group_id' => $groups->find($project->mcp_review_group_id)?->id,
            'done_group_id' => $groups->find($project->mcp_done_group_id)?->id,
            'assignees' => PermissionService::usersWithAccessToProject($project)->map(fn ($u) => ['id' => $u['id'], 'name' => $u['name']]),
            'labels' => Label::orderBy('name')->get(['id', 'name']),
            'priorities' => TaskPriority::orderBy('order')->get(['id', 'label']),
        ];
    }
}
