<?php

namespace App\Http\Requests\Project;

use App\Enums\PricingType;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateProjectRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return true;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $group = ['nullable', 'integer', Rule::exists('task_groups', 'id')
            ->where('project_id', $this->route('project')->id)->whereNull('archived_at')];

        return [
            'mcp_work_group_id' => $group,
            'mcp_review_group_id' => $group,
            'mcp_done_group_id' => $group,
            'name' => ['required', 'string', Rule::unique('projects', 'name')->ignore($this->route('project')->id)],
            'description' => 'string|nullable',
            'default_pricing_type' => ['required', 'string', Rule::enum(PricingType::class)],
            'client_company_id' => 'required|integer|exists:client_companies,id',
            'budget_hours' => 'nullable|numeric|decimal:0,2|between:0.01,999999.99',
            'budget_amount' => 'nullable|numeric|decimal:0,2|between:0.01,42949672.95',
            'rate' => 'numeric|min:0|nullable',
            'users' => 'array',
        ];
    }
}
