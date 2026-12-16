<?php

namespace App\Mcp\Tools;

use App\Mcp\Access;
use App\Models\Activity;
use App\Models\Comment;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\Support\Facades\Gate;
use Laravel\Mcp\Request;
use Laravel\Mcp\Server\Tools\Annotations\IsReadOnly;

#[IsReadOnly]
class GetActivity extends ProjectTool
{
    protected string $description = 'List recent project activity with optional inclusive from and to dates (YYYY-MM-DD). Requires view activities.';

    public function schema(JsonSchema $schema): array
    {
        return parent::schema($schema) + ['from' => $schema->string(), 'to' => $schema->string(), 'page' => $schema->integer()];
    }

    protected function execute(Request $request): array
    {
        Gate::allowIf($request->user()->can('view activities'));
        $project = Access::project($request->get('project_id'));
        $request->validate(['from' => 'sometimes|date_format:Y-m-d', 'to' => 'sometimes|date_format:Y-m-d']);
        $entries = Activity::visibleTo($request->user())->where('project_id', $project->id)
            ->with('user:id,name')->latest('id')
            ->when($request->get('from'), fn ($q, $day) => $q->whereDate('created_at', '>=', $day))
            ->when($request->get('to'), fn ($q, $day) => $q->whereDate('created_at', '<=', $day));
        if (! $request->user()->can('viewAny', [Comment::class, $project])) {
            $entries->where('activity_capable_type', '!=', Comment::class);
        }

        return $this->page($entries, $request->get('page', 1), fn ($entry) => $entry->only('id', 'title', 'subtitle', 'created_at') + ['author' => $entry->user?->name]);
    }
}
