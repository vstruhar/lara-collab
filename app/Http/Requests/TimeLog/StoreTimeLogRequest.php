<?php

namespace App\Http\Requests\TimeLog;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class StoreTimeLogRequest extends FormRequest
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
        return [
            'work_date' => ['sometimes', 'date_format:Y-m-d', 'after_or_equal:1000-01-01'],
            'description' => ['nullable', 'string', 'max:500'],
            'minutes' => ['required', 'integer', 'between:1,65535'],
        ];
    }
}
