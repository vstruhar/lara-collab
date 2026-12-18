<?php

namespace App\Mcp\Tools;

use App\Actions\Task\CreateTask as Create;
use App\Enums\PricingType;
use App\Mcp\Access;
use App\Models\Project;
use App\Models\Task;
use App\Services\SubtaskService;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\Support\Facades\Gate;
use Laravel\Mcp\Request;

class CreateTask extends TaskEdit
{
    protected string $description = 'Create a requested open task. Use get_project for an active starting group. For follow-ups supply source_task_id to link the original and preserve visibility. Ordinary tasks are client-visible and billable.';

    public function schema(JsonSchema $schema): array
    {
        $fields = parent::schema($schema);
        unset($fields['task_id'], $fields['version']);
        $fields['name']->required();
        $fields['group_id']->required();

        return $fields + [
            'source_task_id' => $schema->integer(),
            'subtasks' => $schema->array()->description('Optional checklist in display order.')->items($schema->object([
                'name' => $schema->string()->required(),
                'assigned_to_user_id' => $schema->integer()->nullable(),
                'completed' => $schema->boolean(),
            ])),
        ];
    }

    protected function authorizeWrite(Project $project, ?Task $task, Request $request): void
    {
        Gate::authorize('create', [Task::class, $project]);
    }

    protected function write(Request $request, Project $project, ?Task $task): array
    {
        $request->validate(['name' => 'required|string', 'group_id' => 'required|integer|min:1', 'source_task_id' => 'sometimes|integer|min:1']);
        Project::whereKey($project->id)->lockForUpdate()->firstOrFail();

        $source = null;
        if ($id = $request->get('source_task_id')) {
            $source = Access::task($project, $id, true);
        }
        $fields = $this->fields($request, $project, hiddenSource: (bool) $source?->hidden_from_clients);
        if ($source) {
            $link = e(route('projects.tasks.open', [$project, $source]));
            $fields['description'] = $this->clean(($fields['description'] ?? '')."<p>Follow-up to <a href=\"$link\">#{$source->number}</a></p>", 'description');
        }

        $hidden = $source?->hidden_from_clients || ($fields['hidden_from_clients'] ?? false);
        $fields['hidden_from_clients'] = $hidden;
        if (isset($fields['fixed_price'])) {
            // The creation action accepts major units, while updates use cents.
            $fields['fixed_price'] /= 100;
        }
        $fields += $request->validate(SubtaskService::draftRules($project, $hidden));
        $created = (new Create)->create($project, $fields + [
            'assigned_to_user_id' => null, 'description' => null,
            'due_on' => null, 'estimation' => null, 'fixed_price' => null,
            'pricing_type' => ($project->default_pricing_type ?? PricingType::HOURLY)->value,
            'billable' => true,
            'subscribed_users' => [$request->user()->id],
        ]);

        return ['task_id' => $created->id];
    }
}
