<?php

namespace App\Mcp\Tools;

use App\Models\Project;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\Support\Facades\Gate;
use Laravel\Mcp\Request;
use Laravel\Mcp\Server\Tools\Annotations\IsReadOnly;

#[IsReadOnly]
class ListProjects extends ProjectTool
{
    protected string $description = 'List accessible projects by name with links to their boards.';

    public function schema(JsonSchema $schema): array
    {
        return ['search' => $schema->string(), 'page' => $schema->integer()];
    }

    protected function execute(Request $request): array
    {
        Gate::authorize('viewAny', Project::class);
        Gate::authorize('view tasks');
        $request->validate(['search' => 'sometimes|string|max:200']);
        $projects = Project::visibleTo($request->user())
            ->when($request->get('search'), fn ($q, $term) => $q->whereLike('name', "%$term%"))
            ->orderBy('name')->orderBy('id');

        return $this->page($projects, $request->get('page', 1), fn ($project) => [
            'id' => $project->id, 'name' => $project->name, 'url' => route('projects.tasks', $project),
        ]);
    }
}
