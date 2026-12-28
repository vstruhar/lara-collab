<?php

namespace App\Http\Requests\Project;

use Illuminate\Validation\Rule;

class UpdateProjectRequest extends StoreProjectRequest
{
    public function rules(): array
    {
        $group = ['nullable', 'integer', Rule::exists('task_groups', 'id')
            ->where('project_id', $this->route('project')->id)->whereNull('archived_at')];

        return [
            ...parent::rules(),
            'mcp_work_group_id' => $group,
            'mcp_review_group_id' => $group,
            'mcp_done_group_id' => $group,
            'name' => ['required', 'string', Rule::unique('projects', 'name')->ignore($this->route('project')->id)],
        ];
    }
}
