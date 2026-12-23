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
        if (! $this->routeIs('invoices.preview')) {
            return true;
        }

        $invoice = $this->route('invoice');

        return $invoice ? $this->user()->can('update', $invoice) : $this->user()->can('create', Invoice::class);
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $color = ['sometimes', 'required', 'string', 'regex:/^#[a-fA-F0-9]{6}$/D'];
        $design = [
            'template' => ['sometimes', 'required', 'string', Rule::in(Invoice::TEMPLATES)],
            'primary_color' => $color,
            'secondary_color' => $color,
        ];

        if ($this->routeIs('invoices.preview') && $this->boolean('sample')) {
            return $design;
        }

        $amount = ['required', 'integer', 'between:1,'.Invoice::MAX_AMOUNT];
        $fixed = $this->type === InvoiceEnum::TYPE_FIXED_AMOUNT->value;

        return [
            ...$design,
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
