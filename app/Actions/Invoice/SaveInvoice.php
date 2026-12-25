<?php

namespace App\Actions\Invoice;

use App\Enums\Invoice as InvoiceEnum;
use App\Models\ClientCompany;
use App\Models\Invoice;
use App\Models\OwnerCompany;
use App\Models\Task;
use App\Services\InvoiceService;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

class SaveInvoice
{
    public function save(Invoice $invoice, array $data): Invoice
    {
        return DB::transaction(function () use ($invoice, $data) {
            if ($invoice->exists) {
                $invoice = Invoice::lockForUpdate()->findOrFail($invoice->id);
                // Check the work this edit can detach after locking the current invoice.
                Gate::authorize('viewTasks', $invoice);
            }

            [$owner, $tasks] = $this->prepare($invoice, $data, lockTasks: true);
            $invoice->save();

            if (! $invoice->wasRecentlyCreated) {
                $invoice->tasks()->whereKeyNot($tasks->modelKeys())->update(['invoice_id' => null]);
            }
            Task::whereKey($tasks->modelKeys())->update(['invoice_id' => $invoice->id]);

            $user = auth()->user();
            $design = $invoice->design();
            $designChanged = $invoice->wasRecentlyCreated || $invoice->wasChanged(array_keys($design));
            if ($designChanged && $design != $user->defaultInvoiceDesign()) {
                $user->invoice_design = $design;
                $user->save();
            }

            InvoiceService::generate($invoice, $owner, $tasks);

            return $invoice;
        });
    }

    public function prepare(Invoice $invoice, array $data, bool $lockTasks = false): array
    {
        if (! $invoice->exists) {
            $invoice->created_at = now();
            $invoice->created_by_user_id = auth()->id();
            $invoice->status = InvoiceEnum::STATUS_NEW->value;
            $invoice->due_date = today()->addWeeks(2)->toDateString();
        }

        $client = ClientCompany::with('currency')->find($data['client_company_id']);
        if (! $client?->currency) {
            throw ValidationException::withMessages(['client_company_id' => 'Select a client with a currency.']);
        }

        // Lock the selected work before pricing it so two invoices cannot claim the same task.
        $tasks = Task::visibleTo(auth()->user())
            ->availableForInvoice($invoice->id)
            ->whereIn('project_id', $data['projects'])
            ->whereKey($data['tasks'])
            ->with('project:id,name')
            ->withSum('timeLogs AS total_minutes', 'minutes')
            ->when($lockTasks, fn ($query) => $query->lockForUpdate())
            ->get();

        if ($tasks->count() !== count($data['tasks'])) {
            throw ValidationException::withMessages(['tasks' => 'Select completed, billable tasks that are not on another invoice.']);
        }

        $owner = OwnerCompany::with('country')->firstOrFail();
        $invoice->clientCompany()->associate($client);
        $invoice->fill(array_intersect_key($data, Invoice::DEFAULT_DESIGN));
        $invoice->number = $data['number'];
        $invoice->type = $data['type'];
        $invoice->note = $data['note'] ?? null;
        $invoice->hourly_rate = $invoice->isFixedAmount() ? null : (int) $data['hourly_rate'];

        if ($invoice->isFixedAmount()) {
            $amount = (int) $data['fixed_amount'];
        } else {
            [$hourly, $fixed] = $tasks->partition(fn (Task $task) => $task->isHourly());
            $amount = InvoiceService::hourlyAmount($hourly->sum('total_minutes'), $invoice->hourly_rate)
                + $fixed->sum('fixed_price');
        }

        $total = $amount + intdiv($amount * $owner->tax + 5000, 10000);
        if ($total > Invoice::MAX_AMOUNT) {
            $field = $invoice->isFixedAmount() ? 'fixed_amount' : 'hourly_rate';
            throw ValidationException::withMessages([$field => 'The invoice total including tax is too large.']);
        }

        $invoice->amount = $amount;
        $invoice->amount_with_tax = $total;

        return [$owner, $tasks];
    }
}
