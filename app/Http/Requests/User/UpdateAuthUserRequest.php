<?php

namespace App\Http\Requests\User;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\File;

class UpdateAuthUserRequest extends FormRequest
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
            'job_title' => 'required|string',
            'name' => 'required|string',
            'phone' => 'string|nullable',
            'email' => [
                'required',
                $this->input('email') === $this->user()->email ? 'email:rfc' : 'email:rfc,dns',
                Rule::unique('users')->ignore($this->user()),
            ],
            'password' => 'nullable|min:8|confirmed',
            'avatar' => [File::image(), 'nullable'],
        ];
    }
}
