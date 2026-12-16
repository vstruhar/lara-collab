<?php

namespace App\Http\Requests\Client;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\File;

class UpdateClientRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        abort_unless($this->user()->can('edit client user'), 401);
        abort_unless($this->route('user')->hasExactRoles('client'), 404);

        return true;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $client = $this->route('user');

        return [
            'name' => 'required|string',
            'phone' => 'string|nullable',
            'email' => [
                'required',
                $this->input('email') === $client->email ? 'email:rfc' : 'email:rfc,dns',
                Rule::unique('users')->ignore($client),
            ],
            'password' => 'nullable|min:8|confirmed',
            'avatar' => [File::image(), 'nullable'],
            'companies' => 'required|array|min:1',
        ];
    }
}
