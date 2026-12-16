<?php

use App\Models\Invoice;
use App\Models\OwnerCompany;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

uses(RefreshDatabase::class);

beforeEach(function () {
    resetPermissionServiceCache();
    seedAccessControl();
    createOwnerCompany();
    $this->admin = createAdmin();
    $this->actingAs($this->admin);

    [
        'company' => $this->company,
        'project' => $this->project,
        'task' => $this->task,
    ] = createProjectWithTask();

    $this->company->update(['currency_id' => OwnerCompany::first()->currency_id]);
    $this->task->timeLogs()->create([
        'user_id' => $this->admin->id,
        'minutes' => 60,
    ]);
});

function invoicePayload(string $number): array
{
    return [
        'number' => $number,
        'client_company_id' => test()->company->id,
        'projects' => [test()->project->id],
        'tasks' => [test()->task->id],
        'type' => 'default',
        'hourly_rate' => 100,
        'note' => 'Thanks for the work',
    ];
}

it('lists invoices and opens the create form', function () {
    OwnerCompany::first()->update(['tax' => 825]);

    $this->get(route('invoices.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('Invoices/Index'));

    $this->get(route('invoices.create'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Invoices/Create')
            ->where('taxBasisPoints', 825)
            ->where('dueDate', today()->addWeeks(2)->toDateString())
            ->where('nextNumber', today()->year.'0001'));
});

it('filters invoices by status and sorts the matches by company name', function () {
    $this->company->update(['name' => 'Zebra']);
    $other = $this->company->replicate();
    $other->name = 'Alpha';
    $other->save();
    foreach ([$this->company, $other, $this->company] as $index => $company) {
        Invoice::create([
            'client_company_id' => $company->id,
            'created_by_user_id' => $this->admin->id,
            'number' => '2026000'.($index + 1),
            'type' => 'fixed_amount',
            'amount' => 10000,
            'status' => $index === 2 ? 'new' : 'sent',
        ]);
    }

    $this->get(route('invoices.index', ['status' => 'sent', 'sort' => ['name' => 'asc']]))
        ->assertInertia(fn (Assert $page) => $page
            ->where('counts.active', 2)
            ->where('items.data.0.client_company.name', 'Alpha')
            ->where('items.data.1.client_company.name', 'Zebra'));
});

it('creates an invoice and stores its pdf', function () {
    Storage::fake('invoices');

    $this->post(route('invoices.store'), invoicePayload('20260001'))
        ->assertRedirect(route('invoices.index'))
        ->assertSessionHas('flash.title', 'Invoice created');

    $invoice = Invoice::where('number', '20260001')->first();

    expect($invoice)->not->toBeNull()
        ->and($invoice->filename)->not->toBeNull()
        ->and($invoice->status)->toBe('new')
        ->and($this->task->fresh()->invoice_id)->toBe($invoice->id);

    Storage::disk('invoices')->assertExists($invoice->filename);
});

it('updates an invoice, changes its status, and serves the pdf', function () {
    Storage::fake('invoices');

    $this->post(route('invoices.store'), invoicePayload('20260001'));
    $invoice = Invoice::where('number', '20260001')->first();

    $this->get(route('invoices.edit', $invoice))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('Invoices/Edit'));

    DB::enableQueryLog();
    $this->put(route('invoices.update', $invoice), invoicePayload('20260002'))
        ->assertRedirect(route('invoices.index'))
        ->assertSessionHas('flash.title', 'Invoice updated');
    DB::disableQueryLog();

    // MySQL rejects task ordering on a distinct project ID lookup, but SQLite accepts it.
    foreach (DB::getQueryLog() as $entry) {
        $sql = str_replace(['"', '`'], '', $entry['query']);
        expect($sql)->not->toMatch('/select distinct (?:tasks\.)?project_id from tasks .*order by .*order_column/i');
    }

    $invoice->refresh();

    expect($invoice->number)->toBe('20260002');
    Storage::disk('invoices')->assertExists($invoice->filename);

    $this->from(route('invoices.index'))
        ->put(route('invoices.status', $invoice), ['status' => 'paid'])
        ->assertRedirect(route('invoices.index'));

    expect($invoice->fresh()->status)->toBe('paid');

    $this->get(route('invoices.pdf', $invoice))->assertOk();
    $this->get(route('invoices.download', $invoice))->assertOk();
});

it('archives and restores an invoice', function () {
    Storage::fake('invoices');

    $this->post(route('invoices.store'), invoicePayload('20260001'));
    $invoice = Invoice::where('number', '20260001')->first();

    $this->from(route('invoices.index'))
        ->delete(route('invoices.destroy', $invoice))
        ->assertRedirect(route('invoices.index'))
        ->assertSessionHas('flash.title', 'Invoice archived');

    expect(Invoice::withArchived()->find($invoice->id)->archived_at)->not->toBeNull();

    $this->from(route('invoices.index'))
        ->post(route('invoices.restore', $invoice->id))
        ->assertRedirect(route('invoices.index'))
        ->assertSessionHas('flash.title', 'Invoice restored');

    expect(Invoice::find($invoice->id))->not->toBeNull();
});

it('checks project access and task membership on invoice writes', function () {
    Storage::fake('invoices');

    $this->post(route('invoices.store'), invoicePayload('20260001'))->assertRedirect();
    $invoice = Invoice::where('number', '20260001')->firstOrFail();

    ['project' => $foreignProject, 'task' => $foreignTask] = createProjectWithTask();
    $editor = User::factory()->create();
    $editor->givePermissionTo('view project', 'create invoice', 'edit invoice');
    $this->project->users()->attach($editor);
    resetPermissionServiceCache();
    $this->actingAs($editor);

    $payload = invoicePayload('20260002');
    $payload['tasks'] = [$foreignTask->id];
    $this->postJson(route('invoices.store'), $payload)->assertUnprocessable()->assertJsonValidationErrors('tasks');
    $this->putJson(route('invoices.update', $invoice), $payload)->assertUnprocessable()->assertJsonValidationErrors('tasks');

    $payload['projects'] = [$foreignProject->id];
    $this->postJson(route('invoices.store'), $payload)->assertForbidden();
    $this->putJson(route('invoices.update', $invoice), $payload)->assertForbidden();

    expect($foreignTask->fresh()->invoice_id)->toBeNull()
        ->and($this->task->fresh()->invoice_id)->toBe($invoice->id)
        ->and($invoice->fresh()->number)->toBe('20260001');
});
