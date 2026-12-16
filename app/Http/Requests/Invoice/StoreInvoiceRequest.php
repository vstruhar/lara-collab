<?php

namespace App\Http\Requests\Invoice;

use App\Enums\Invoice as InvoiceEnum;
use App\Models\Invoice;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreInvoiceRequest extends FormRequest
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
        $amount = ['required', 'integer', 'between:1,'.Invoice::MAX_AMOUNT];
        $fixed = $this->type === InvoiceEnum::TYPE_FIXED_AMOUNT->value;

        return [
            'number' => ['required', 'string', 'max:255'],
            'client_company_id' => ['required', 'integer', 'exists:client_companies,id'],
            'projects' => ['required', 'array', 'list', 'min:1'],
            'projects.*' => ['required', 'integer', 'distinct'],
            'tasks' => ['required', 'array', 'list', 'min:1'],
            'tasks.*' => ['required', 'integer', 'distinct'],
            'type' => ['required', 'string', Rule::in(['default', 'fixed_amount'])],
            'hourly_rate' => $fixed ? ['exclude'] : $amount,
            'fixed_amount' => $fixed ? $amount : ['exclude'],
            'note' => ['string', 'nullable'],
        ];
    }
}
