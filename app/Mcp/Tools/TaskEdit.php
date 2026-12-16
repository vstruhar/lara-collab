<?php

namespace App\Mcp\Tools;

use App\Models\Label;
use App\Models\Project;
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
            'name' => $schema->string(),
            'description' => $schema->string()->nullable(),
            'assigned_to_user_id' => $schema->integer()->nullable(),
            'due_on' => $schema->string()->description('YYYY-MM-DD')->nullable(),
            'priority_id' => $schema->integer()->nullable(),
            'labels' => $schema->array()->items($schema->integer())->description('Full list of label IDs, replacing existing labels.'),
        ];
    }

    protected function fields(Request $request, Project $project): array
    {
        $fields = $request->validate([
            'name' => 'sometimes|required|string|max:255',
            'description' => ['nullable', 'string', 'max:'.RichTextSanitizer::MAX_LENGTH],
            'assigned_to_user_id' => ['nullable', 'integer', Rule::in(PermissionService::usersWithAccessToProject($project)->pluck('id'))],
            'due_on' => 'nullable|date_format:Y-m-d',
            'priority_id' => ['nullable', 'integer', Rule::exists(TaskPriority::class, 'id')->whereNull('archived_at')],
            'labels' => 'sometimes|array|list|max:100',
            'labels.*' => ['required', 'integer', 'distinct', Rule::exists(Label::class, 'id')->whereNull('archived_at')],
        ]);
        if (isset($fields['description'])) {
            $fields['description'] = $this->clean($fields['description'], 'description');
        }
        if (! $fields) {
            throw ValidationException::withMessages(['fields' => 'Supply at least one task field.']);
        }

        return $fields;
    }
}
