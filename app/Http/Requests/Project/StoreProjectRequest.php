<?php

namespace App\Http\Requests\Project;

use App\Enums\PricingType;
use App\Models\Project;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreProjectRequest extends FormRequest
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
        $group = ['nullable', 'string', Rule::in(array_column(Project::DEFAULT_TASK_GROUPS, 'name'))];

        return [
            'mcp_work_group_id' => $group,
            'mcp_review_group_id' => $group,
            'mcp_done_group_id' => $group,
            'name' => ['required', 'string', Rule::unique('projects', 'name')],
            'icon' => $this->hasFile('icon')
                ? 'bail|image|mimes:jpg,jpeg,png,webp|max:2048|dimensions:max_width=4096,max_height=4096'
                : ['nullable', 'string', 'regex:/^#[a-fA-F0-9]{6}$/D'],
            'description' => 'string|nullable',
            'default_pricing_type' => ['required', 'string', Rule::enum(PricingType::class)],
            'client_company_id' => 'required|integer|exists:client_companies,id',
            'budget_hours' => 'nullable|numeric|decimal:0,2|between:0.01,999999.99',
            'budget_amount' => 'nullable|numeric|decimal:0,2|between:0.01,42949672.95',
            'rate' => 'numeric|min:0|nullable',
            'users' => 'nullable|array',
        ];
    }
}
