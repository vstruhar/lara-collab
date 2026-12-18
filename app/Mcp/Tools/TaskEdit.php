<?php

namespace App\Mcp\Tools;

use App\Enums\PricingType;
use App\Models\Label;
use App\Models\Project;
use App\Models\Task;
use App\Models\TaskPriority;
use App\Services\PermissionService;
use App\Services\RichTextSanitizer;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Laravel\Mcp\Request;

abstract class TaskEdit extends WriteTool
{
    public function schema(JsonSchema $schema): array
    {
        return parent::schema($schema) + [
            'group_id' => $schema->integer()->description('Active column in this project.'),
            'estimation' => $schema->number()->nullable(),
            'pricing_type' => $schema->string()->enum(['hourly', 'fixed']),
            'fixed_price' => $schema->integer()->nullable()->description('Price in cents for fixed pricing.'),
            'billable' => $schema->boolean(),
            'hidden_from_clients' => $schema->boolean(),
            'subscribed_users' => $schema->array()->items($schema->integer())->description('Replace all subscribers with these project user IDs.'),
            'name' => $schema->string(),
            'description' => $schema->string()->nullable(),
            'assigned_to_user_id' => $schema->integer()->nullable(),
            'due_on' => $schema->string()->description('YYYY-MM-DD')->nullable(),
            'priority_id' => $schema->integer()->nullable(),
            'labels' => $schema->array()->items($schema->integer())->description('Full list of label IDs, replacing existing labels.'),
        ];
    }

    protected function fields(Request $request, Project $project, ?Task $task = null, bool $hiddenSource = false): array
    {
        $hidden = $hiddenSource || (bool) $request->get('hidden_from_clients', $task?->hidden_from_clients ?? false);
        $people = PermissionService::subtaskAssigneeIds($project, $hidden);
        $fields = $request->validate([
            'group_id' => 'sometimes|integer|min:1',
            'estimation' => 'nullable|numeric|between:0,9999.99|decimal:0,2',
            'pricing_type' => ['sometimes', Rule::enum(PricingType::class)],
            'fixed_price' => 'nullable|integer|between:0,4294967295',
            'billable' => 'sometimes|boolean',
            'hidden_from_clients' => 'sometimes|boolean',
            'subscribed_users' => 'sometimes|array|list',
            'subscribed_users.*' => ['required', 'integer', 'distinct', Rule::in($people)],
            'name' => 'sometimes|required|string|max:255',
            'description' => ['nullable', 'string', 'max:'.RichTextSanitizer::MAX_LENGTH],
            'assigned_to_user_id' => ['nullable', 'integer', Rule::in($people)],
            'due_on' => 'nullable|date_format:Y-m-d',
            'priority_id' => ['nullable', 'integer', Rule::exists(TaskPriority::class, 'id')->whereNull('archived_at')],
            'labels' => 'sometimes|array|list|max:100',
            'labels.*' => ['required', 'integer', 'distinct', Rule::exists(Label::class, 'id')->whereNull('archived_at')],
        ]);
        if (isset($fields['group_id'])) {
            $project->taskGroups()->lockForUpdate()->findOrFail($fields['group_id']);
        }
        $user = $request->user();
        if (isset($fields['hidden_from_clients']) && $user->hasRole('client')) {
            throw ValidationException::withMessages(['hidden_from_clients' => 'Clients cannot change visibility.']);
        }
        if (array_intersect(array_keys($fields), ['pricing_type', 'fixed_price', 'billable']) && ! $user->hasAnyPermission(['view time logs', 'add time log'])) {
            throw ValidationException::withMessages(['pricing_type' => 'Billing is unavailable.']);
        }
        $pricing = $fields['pricing_type'] ?? $task?->pricing_type?->value ?? $project->default_pricing_type?->value;
        if (isset($fields['fixed_price']) && $pricing !== PricingType::FIXED->value) {
            throw ValidationException::withMessages(['fixed_price' => 'Choose fixed pricing first.']);
        }
        if (isset($fields['description'])) {
            $fields['description'] = $this->clean($fields['description'], 'description');
        }
        if (! $fields) {
            throw ValidationException::withMessages(['fields' => 'Supply at least one task field.']);
        }

        return $fields;
    }
}
