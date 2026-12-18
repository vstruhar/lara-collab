<?php

namespace App\Mcp\Tools;

use App\Mcp\Access;
use App\Mcp\TaskData;
use App\Models\Project;
use App\Models\Task;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\Support\Facades\Gate;
use Laravel\Mcp\Request;
use Laravel\Mcp\Server\Tools\Annotations\IsReadOnly;

#[IsReadOnly]
class SearchTasks extends ProjectTool
{
    protected string $description = 'Find visible tasks. Filter by group_id for board order. Numbers repeat between projects. Ask the user to resolve ambiguous matches. Dates are inclusive YYYY-MM-DD.';

    public function schema(JsonSchema $schema): array
    {
        return [
            'project_id' => $schema->integer(), 'search' => $schema->string()->description('Title contains'),
            'number' => $schema->integer(), 'mine' => $schema->boolean(), 'assignee_id' => $schema->integer(),
            'priority_id' => $schema->integer(), 'group_id' => $schema->integer(), 'label_id' => $schema->integer(),
            'due_from' => $schema->string(), 'due_to' => $schema->string(), 'overdue' => $schema->boolean(),
            'archived' => $schema->boolean()->description('True returns archived tasks only.'), 'completed' => $schema->boolean(), 'page' => $schema->integer(),
        ];
    }

    protected function execute(Request $request): array
    {
        $user = $request->user();
        Gate::authorize('viewAny', Project::class);
        Gate::allowIf($user->can('view tasks') && $user->can('view project'));
        $filters = $request->validate([
            'archived' => 'sometimes|boolean', 'search' => 'sometimes|string|max:255', 'number' => 'sometimes|integer|min:1',
            'mine' => 'sometimes|boolean', 'assignee_id' => 'sometimes|integer',
            'group_id' => 'sometimes|integer', 'label_id' => 'sometimes|integer',
            'priority_id' => 'sometimes|integer', 'due_from' => 'sometimes|date_format:Y-m-d',
            'due_to' => 'sometimes|date_format:Y-m-d', 'overdue' => 'sometimes|boolean', 'completed' => 'sometimes|boolean',
        ]);

        $tasks = Task::visibleTo($user)->whereHas('project', fn ($query) => $query->visibleTo($user))
            ->with([...TaskData::RELATIONS, 'project:id,name'])->when(isset($filters['group_id']), fn ($query) => $query->boardOrder(),
                fn ($query) => $query->withoutGlobalScope('ordered')->orderByDesc('id'));
        if ($filters['archived'] ?? false) {
            $tasks->onlyArchived();
        }
        if ($project = $request->get('project_id')) {
            $tasks->where('project_id', Access::project($project)->id);
        }
        foreach (['number', 'priority_id', 'group_id', 'assignee_id'] as $key) {
            if (isset($filters[$key])) {
                $tasks->where($key === 'assignee_id' ? 'assigned_to_user_id' : $key, $filters[$key]);
            }
        }
        if (isset($filters['completed'])) {
            $tasks->whereNull('completed_at', 'and', (bool) $filters['completed']);
        }
        if (isset($filters['overdue'])) {
            if ($filters['overdue']) {
                $tasks->whereDate('due_on', '<', today())->whereNull('completed_at');
            } else {
                $tasks->where(fn ($q) => $q->whereDate('due_on', '>=', today())->orWhereNull('due_on')->orWhereNotNull('completed_at'));
            }
        }
        $tasks->when($filters['mine'] ?? false, fn ($q) => $q->where('assigned_to_user_id', $user->id))
            ->when($filters['label_id'] ?? null, fn ($q, $id) => $q->whereHas('labels', fn ($labels) => $labels->whereKey($id)))
            ->when($filters['search'] ?? null, fn ($q, $term) => $q->whereLike('name', "%$term%"))
            ->when($filters['due_from'] ?? null, fn ($q, $date) => $q->whereDate('due_on', '>=', $date))
            ->when($filters['due_to'] ?? null, fn ($q, $date) => $q->whereDate('due_on', '<=', $date));

        return $this->page($tasks, $request->get('page', 1), fn (Task $task) => TaskData::summary($task) + ['project_name' => $task->project->name]);
    }
}
