<?php

use App\Models\Invoice;
use App\Models\OwnerCompany;
use App\Models\User;
use App\Services\InvoiceService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\View;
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
    $this->task->update(['completed_at' => now()]);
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

it('continues the yearly invoice sequence across archived invoices and custom numbers', function () {
    $year = today()->year;
    foreach ([$year.'0002', $year.'0008', 'INV-020'] as $number) {
        $invoice = Invoice::create([
            'client_company_id' => $this->company->id,
            'created_by_user_id' => $this->admin->id,
            'number' => $number,
            'type' => 'fixed_amount',
            'amount' => 10000,
            'status' => 'sent',
        ]);
        if ($number === $year.'0008') {
            $invoice->archive();
        }
    }
    expect(Invoice::getNextNumber())->toBe($year.'0009');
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
        ->and($invoice->only(array_keys(Invoice::DEFAULT_DESIGN)))->toBe(Invoice::DEFAULT_DESIGN)
        ->and($this->task->fresh()->invoice_id)->toBe($invoice->id);

    Storage::disk('invoices')->assertExists($invoice->filename);
});

it('embeds the owner company logo in the invoice PDF template', function () {
    Storage::fake('invoices');
    $public = Storage::fake('invoice-public');
    $this->app->usePublicPath($public->path(''));
    $logo = UploadedFile::fake()->image('logo.png', 150, 40)->get();
    $public->put('storage/company/logo.png', $logo);
    OwnerCompany::sole()->update(['logo' => '/storage/company/logo.png']);
    View::composer('invoices::templates.default', function ($view) use (&$pdf) {
        $pdf = $view->getData()['invoice'];
    });

    $this->post(route('invoices.store'), invoicePayload('INV-LOGO'))->assertRedirect(route('invoices.index'));
    $this->view('invoices::templates.default', ['invoice' => $pdf])
        ->assertSee('data:image/png;base64,'.base64_encode($logo), false);
});

it('shows project names only when billed tasks span projects', function (string $type) {
    Storage::fake('invoices');
    ['project' => $project, 'task' => $task] = createProjectWithTask();
    $project->update(['client_company_id' => $this->company->id, 'name' => 'Mobile App']);
    $task->update(['completed_at' => now(), 'pricing_type' => 'fixed', 'fixed_price' => 500]);
    View::composer('invoices::templates.default', function ($view) use (&$pdf) {
        $pdf = $view->getData()['invoice'];
    });

    $payload = invoicePayload('INV-002');
    $payload['type'] = $type;
    $payload['fixed_amount'] = 2500;
    $payload['projects'][] = $project->id;
    $this->post(route('invoices.store'), $payload)->assertRedirect(route('invoices.index'));
    $this->view('invoices::templates.default', ['invoice' => $pdf])
        ->assertDontSee('>Project</th>', false)->assertDontSee($this->project->name);

    $payload['tasks'][] = $task->id;
    $this->put(route('invoices.update', Invoice::sole()), $payload)->assertRedirect(route('invoices.index'));
    $this->view('invoices::templates.default', ['invoice' => $pdf])
        ->assertSee('>Project</th>', false)->assertSee($this->project->name)->assertSee($project->name);
})->with(['default', 'fixed_amount']);

it('matches combined hours, fixed charges and fractional tax on the invoice and PDF', function () {
    Storage::fake('invoices');
    OwnerCompany::first()->update(['tax' => 825]);
    $this->task->timeLogs()->update(['minutes' => 20]);
    $second = $this->task->replicate();
    $second->fill(['name' => 'Contact', 'number' => 2])->save();
    $second->timeLogs()->create(['user_id' => $this->admin->id, 'minutes' => 20]);
    $fixed = $this->task->replicate();
    $fixed->fill(['name' => 'Design', 'number' => 3, 'pricing_type' => 'fixed', 'fixed_price' => 15000])->save();

    View::composer('invoices::templates.default', function ($view) use (&$pdf) {
        $pdf = $view->getData()['invoice'];
    });
    $payload = invoicePayload('20260001');
    $payload['tasks'] = [$this->task->id, $second->id, $fixed->id];
    $payload['hourly_rate'] = 9500;
    $this->post(route('invoices.store'), $payload)->assertRedirect(route('invoices.index'));
    $invoice = Invoice::sole();
    expect($invoice->amount)->toBe(21365)
        ->and($invoice->amount_with_tax)->toBe(23128)
        ->and(round($pdf->items->sum('sub_total_price'), 2))->toBe(213.65)
        ->and(round($pdf->total_taxes, 2))->toBe(17.63)
        ->and($pdf->total_amount)->toBe(231.28);

    $this->get(route('invoices.edit', $invoice))->assertInertia(fn (Assert $page) => $page
        ->where('taxBasisPoints', 825)
        ->has('projectTasks.0.tasks', 3)
        ->where('dueDate', today()->addWeeks(2)->toDateString())->has('invoice.tasks', 3));

    $this->travel(2)->days();
    $payload['tasks'] = [$this->task->id, $second->id];
    $payload['hourly_rate'] = 1001;
    $this->put(route('invoices.update', $invoice), $payload)->assertRedirect(route('invoices.index'));
    expect($invoice->refresh()->amount)->toBe(671)
        ->and($invoice->amount_with_tax)->toBe(726)
        ->and($pdf->total_amount)->toBe(7.26)
        ->and($invoice->due_date)->toBe(today()->addDays(12)->toDateString())
        ->and($fixed->fresh()->invoice_id)->toBeNull();
});

it('rounds invoice charges to whole cents on create and update', function () {
    Storage::fake('invoices');
    $payload = invoicePayload('20260001');
    $this->task->timeLogs()->update(['minutes' => 11]);
    $payload['hourly_rate'] = 9500;
    $this->post(route('invoices.store'), $payload)->assertRedirect(route('invoices.index'));
    $invoice = Invoice::sole();
    expect($invoice->amount)->toBe(1710);

    $this->task->timeLogs()->update(['minutes' => 30]);
    $payload['hourly_rate'] = 1001;
    $this->put(route('invoices.update', $invoice), $payload)->assertRedirect(route('invoices.index'));
    expect($invoice->refresh()->amount)->toBe(501);
});

it('accepts a fixed invoice without optional fields and preserves a custom invoice number', function () {
    Storage::fake('invoices');
    $payload = invoicePayload('INV-001');
    unset($payload['hourly_rate'], $payload['note']);
    $payload['type'] = 'fixed_amount';
    $payload['fixed_amount'] = 2599;
    View::composer('invoices::templates.default', function ($view) use (&$pdf) {
        $pdf = $view->getData()['invoice'];
    });
    $this->post(route('invoices.store'), $payload)->assertRedirect(route('invoices.index'));
    expect(Invoice::sole()->amount)->toBe(2599)
        ->and($pdf->getSerialNumber())->toBe('INV-001')
        ->and($pdf->total_amount)->toBe(25.99);
});

it('prevents billing the same task twice or billing it to a different client', function () {
    Storage::fake('invoices');
    $other = createProjectWithTask();
    $other['company']->update(['currency_id' => $this->company->currency_id]);
    $payload = invoicePayload('20260001');
    $this->postJson(route('invoices.store'), ['client_company_id' => $other['company']->id] + $payload)
        ->assertUnprocessable()->assertJsonValidationErrors('projects');
    $this->post(route('invoices.store'), $payload)->assertRedirect(route('invoices.index'));
    $invoice = Invoice::sole();
    $this->postJson(route('invoices.store'), invoicePayload('20260002'))
        ->assertUnprocessable()->assertJsonValidationErrors('tasks');
    expect($this->task->fresh()->invoice_id)->toBe($invoice->id);
});

it('excludes unfinished and non-billable work from invoice writes', function (array $changes) {
    Storage::fake('invoices');
    $this->task->update($changes);
    $this->postJson(route('invoices.store'), invoicePayload('20260001'))
        ->assertUnprocessable()->assertJsonValidationErrors('tasks');
    expect(Invoice::count())->toBe(0);
})->with([['changes' => ['billable' => false]], ['changes' => ['completed_at' => null]]]);

it('does not store an invoice or claim its tasks if the taxed total exceeds the column limit', function () {
    Storage::fake('invoices');
    OwnerCompany::first()->update(['tax' => 825]);
    $this->postJson(route('invoices.store'), [
        'type' => 'fixed_amount',
        'fixed_amount' => 4_000_000_000,
    ] + invoicePayload('20260001'))->assertUnprocessable()->assertJsonValidationErrors('fixed_amount');
    expect($this->task->fresh()->invoice_id)->toBeNull()
        ->and(Invoice::count())->toBe(0);
});

it('moves an invoice to the selected client and rejects tasks from other invoices on edit', function () {
    Storage::fake('invoices');
    $this->post(route('invoices.store'), invoicePayload('20260001'))->assertRedirect(route('invoices.index'));
    $first = Invoice::sole();
    $other = createProjectWithTask();
    $other['company']->update(['currency_id' => $this->company->currency_id]);
    $other['task']->update(['completed_at' => now(), 'pricing_type' => 'fixed', 'fixed_price' => 2900]);
    $payload = [
        'client_company_id' => $other['company']->id,
        'projects' => [$other['project']->id],
        'tasks' => [$other['task']->id],
    ] + invoicePayload('20260001');
    $this->put(route('invoices.update', $first), $payload)->assertRedirect(route('invoices.index'));
    expect($first->refresh()->client_company_id)->toBe($other['company']->id)
        ->and($first->amount)->toBe(2900)
        ->and($this->task->fresh()->invoice_id)->toBeNull();

    $this->post(route('invoices.store'), invoicePayload('20260002'))->assertRedirect(route('invoices.index'));
    $this->putJson(route('invoices.update', $first), invoicePayload('20260001'))
        ->assertUnprocessable()->assertJsonValidationErrors('tasks');
    expect($other['task']->fresh()->invoice_id)->toBe($first->id)
        ->and($this->task->fresh()->invoice_id)->not->toBe($first->id);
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
        expect($sql)->not->toMatch('/select distinct .*project_id.* from tasks .*order by .*order_column/i');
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

    ['project' => $foreignProject, 'task' => $foreignTask] = createProjectWithTask();
    $foreignProject->update(['client_company_id' => $this->company->id]);
    $foreignTask->update(['completed_at' => now(), 'pricing_type' => 'fixed', 'fixed_price' => 123400]);
    $editor = User::factory()->create();
    $editor->givePermissionTo('view project', 'view tasks', 'create invoice', 'edit invoice');
    $this->project->users()->attach($editor);
    resetPermissionServiceCache();
    $this->actingAs($editor);

    $payload = invoicePayload('20260002');
    $payload['tasks'] = [$foreignTask->id];
    $this->postJson(route('invoices.store'), $payload)->assertUnprocessable()->assertJsonValidationErrors('tasks');
    $payload['tasks'][] = $this->task->id;
    $this->postJson(route('invoices.store'), $payload)->assertUnprocessable()->assertJsonValidationErrors('tasks');
    $this->postJson(route('invoices.preview'), $payload)->assertUnprocessable()->assertJsonValidationErrors('tasks');
    expect(Invoice::count())->toBe(0)
        ->and(Storage::disk('invoices')->allFiles())->toBe([])
        ->and($this->task->fresh()->invoice_id)->toBeNull();

    $this->post(route('invoices.store'), invoicePayload('20260001'))->assertRedirect(route('invoices.index'));
    $invoice = Invoice::sole();
    $original = Storage::disk('invoices')->get($invoice->filename);
    $this->putJson(route('invoices.update', $invoice), ['tasks' => [$foreignTask->id]] + $payload)
        ->assertUnprocessable()->assertJsonValidationErrors('tasks');
    $this->putJson(route('invoices.update', $invoice), $payload)->assertUnprocessable()->assertJsonValidationErrors('tasks');
    $this->postJson(route('invoices.preview', $invoice), $payload)->assertUnprocessable()->assertJsonValidationErrors('tasks');

    $payload['projects'][] = $foreignProject->id;
    $this->postJson(route('invoices.store'), $payload)->assertForbidden();
    $this->putJson(route('invoices.update', $invoice), $payload)->assertForbidden();

    expect($foreignTask->fresh()->invoice_id)->toBeNull()
        ->and($this->task->fresh()->invoice_id)->toBe($invoice->id)
        ->and(Invoice::sole()->number)->toBe('20260001')
        ->and(Storage::disk('invoices')->get($invoice->filename))->toBe($original);
});

it('requires access to every invoiced project before serving the PDF or replacing tasks', function () {
    Storage::fake('invoices');
    ['project' => $project, 'task' => $task] = createProjectWithTask();
    $project->update(['client_company_id' => $this->company->id]);
    $task->update(['completed_at' => now(), 'pricing_type' => 'fixed', 'fixed_price' => 123400]);
    $payload = invoicePayload('INV-PRIVATE');
    $payload['projects'][] = $project->id;
    $payload['tasks'][] = $task->id;
    $this->post(route('invoices.store'), $payload)->assertRedirect(route('invoices.index'));
    $invoice = Invoice::sole();

    $editor = User::factory()->create();
    $editor->givePermissionTo('view project', 'view tasks', 'edit invoice', 'download invoice', 'print invoice');
    $this->project->users()->attach($editor);
    resetPermissionServiceCache();
    $this->actingAs($editor);
    $this->getJson(route('invoices.download', $invoice))->assertForbidden();
    $this->getJson(route('invoices.pdf', $invoice))->assertForbidden();
    $this->putJson(route('invoices.update', $invoice), invoicePayload('INV-REPLACED'))->assertForbidden();
    expect($task->fresh()->invoice_id)->toBe($invoice->id);

    $task->archive();
    $project->archive();
    $this->company->archive();
    resetPermissionServiceCache();
    $this->getJson(route('invoices.download', $invoice))->assertForbidden();

    $project->users()->attach($editor);
    resetPermissionServiceCache();
    $this->get(route('invoices.download', $invoice))->assertOk();
    $this->get(route('invoices.pdf', $invoice))->assertOk();
});

it('protects hidden work from clients with invoice permissions', function () {
    Storage::fake('invoices');
    $hidden = $this->task->replicate();
    $hidden->fill(['number' => 2, 'hidden_from_clients' => true])->save();
    $client = User::factory()->create()->assignRole('client');
    $client->givePermissionTo('create invoice', 'edit invoice', 'download invoice', 'print invoice');
    $this->company->clients()->attach($client);
    $payload = invoicePayload('INV-HIDDEN');
    $payload['tasks'][] = $hidden->id;

    $this->actingAs($client)->postJson(route('invoices.store'), $payload)->assertJsonValidationErrors('tasks');
    $this->actingAs($this->admin)->post(route('invoices.store'), $payload)->assertRedirect(route('invoices.index'));
    $invoice = Invoice::sole();
    $this->actingAs($client);
    $this->getJson(route('invoices.download', $invoice))->assertForbidden();
    $this->getJson(route('invoices.pdf', $invoice))->assertForbidden();
    $this->getJson(route('invoices.edit', $invoice))->assertForbidden();
    $this->postJson(route('invoices.preview', $invoice), invoicePayload('DRAFT'))->assertForbidden();
    $this->putJson(route('invoices.update', $invoice), invoicePayload('INV-REPLACED'))->assertForbidden();
    expect($hidden->fresh()->invoice_id)->toBe($invoice->id);
});

it('rejects duplicate work, unavailable projects and clients without currency before claiming tasks', function () {
    Storage::fake('invoices');
    $url = route('invoices.store');
    $data = invoicePayload('INV-INVALID');
    $this->postJson($url, ['tasks' => [$this->task->id, $this->task->id]] + $data)
        ->assertJsonValidationErrors('tasks.1');
    $this->postJson($url, ['projects' => [999999]] + $data)->assertJsonValidationErrors('projects');
    $this->company->update(['currency_id' => null]);
    $this->postJson($url, $data)->assertJsonValidationErrors('client_company_id');

    expect($this->task->fresh()->invoice_id)->toBeNull()
        ->and(Invoice::count())->toBe(0)
        ->and(Storage::disk('invoices')->allFiles())->toBe([]);
});

it('validates status and enforces separate invoice permissions before serving files', function () {
    Storage::fake('invoices');
    $invoice = Invoice::create([
        'client_company_id' => $this->company->id, 'created_by_user_id' => $this->admin->id,
        'number' => 'INV-STATUS', 'type' => 'fixed_amount', 'amount' => 1200,
        'status' => 'sent', 'filename' => 'missing.pdf',
    ]);
    $url = route('invoices.status', $invoice);
    $this->putJson($url, ['status' => 'pending'])->assertJsonValidationErrors('status');
    $this->get(route('invoices.pdf', $invoice))->assertNotFound();

    $this->actingAs(User::factory()->create()->givePermissionTo('view invoices'));
    $this->putJson($url, ['status' => 'paid'])->assertForbidden();
    $this->getJson(route('invoices.pdf', $invoice))->assertForbidden();
    $this->getJson(route('invoices.download', $invoice))->assertForbidden();
    expect($invoice->fresh()->status)->toBe('sent');
});

it('keeps archived work on its own invoice when only the note changes', function () {
    Storage::fake('invoices');
    $other = $this->task->replicate();
    $other->fill(['name' => 'Second', 'number' => 2])->save();
    $other->timeLogs()->create(['user_id' => $this->admin->id, 'minutes' => 60]);
    $payload = invoicePayload('INV-ARCHIVE');
    $payload['hourly_rate'] = 10000;
    $payload['tasks'][] = $other->id;
    $this->post(route('invoices.store'), $payload)->assertRedirect(route('invoices.index'));
    $invoice = Invoice::sole();
    expect($invoice->amount)->toBe(20000);

    $other->archive();
    $unbilled = $this->task->replicate();
    $unbilled->fill(['number' => 3, 'invoice_id' => null])->save();
    $unbilled->archive();

    $edit = $this->get(route('invoices.edit', $invoice))->assertOk();
    $ids = array_column($edit->inertiaProps('invoice.tasks'), 'id');
    expect($ids)->toEqualCanonicalizing($payload['tasks'])
        ->and(array_column($edit->inertiaProps('projectTasks.0.tasks'), 'id'))->toEqualCanonicalizing($ids);

    $payload['tasks'] = $ids;
    $payload['note'] = 'Updated payment instructions';
    $this->put(route('invoices.update', $invoice), $payload)->assertRedirect(route('invoices.index'));
    expect($invoice->refresh()->amount)->toBe(20000)
        ->and($other->fresh()->invoice_id)->toBe($invoice->id)
        ->and($other->fresh()->isArchived())->toBeTrue();

    $payload['tasks'][] = $unbilled->id;
    $this->putJson(route('invoices.update', $invoice), $payload)->assertJsonValidationErrors('tasks');
});

it('previews every design with sample or draft data without saving', function (string $template) {
    Storage::fake('invoices');
    $design = ['template' => $template, 'primary_color' => '#F4EBC6', 'secondary_color' => '#2A4032'];
    $url = route('invoices.preview');
    $sample = $this->postJson($url, ['sample' => true] + $design)->assertOk()->json('html');
    expect($sample)->toContain('Payment reference: <strong>INV-0042</strong>', '<body class="'.$template.'">', '<th scope="col">Description</th>')
        ->and(substr_count($sample, '$2,052.00'))->toBe(2);
    if ($template === 'ledger') {
        expect($sample)->toContain('>Payment reference</div>')->not->toContain('>Currency</div>');
    }
    if ($template === 'modern') {
        expect($sample)->toContain('<div class="notes">');
    }

    $payload = $design + ['note' => '<b>First</b>'.PHP_EOL.'Second'] + invoicePayload('DRAFT-42');
    $preview = $this->postJson($url, $payload)->assertOk()->json('html');
    if ($template === 'modern') {
        expect($preview)->toContain('<div class="notes panel">');
    }
    expect($preview)
        ->toContain('<body class="'.$template.'">', '#F4EBC6', '#2A4032', 'DRAFT-42', $this->task->name, '$1.00', '&lt;b&gt;First&lt;/b&gt;')
        ->not->toContain('<b>First</b>', 'INV-0042')
        ->and(Invoice::count())->toBe(0)
        ->and($this->task->refresh()->invoice_id)->toBeNull()
        ->and(Storage::disk('invoices')->allFiles())->toBe([]);
})->with(['classic', 'modern', 'studio', 'ledger']);

it('remembers invoice designs per user and ignores unrelated edits to older invoices', function () {
    Storage::fake('invoices');
    $design = ['template' => 'ledger', 'primary_color' => '#174865', 'secondary_color' => '#762328'];
    $first = invoicePayload('INV-FIRST') + $design;
    $this->post(route('invoices.store'), $first)->assertRedirect(route('invoices.index'));
    $invoice = Invoice::sole();

    $this->actingAs(createAdmin())->get(route('invoices.create'))
        ->assertInertia(fn (Assert $page) => $page->where('defaultDesign', Invoice::DEFAULT_DESIGN));
    $this->actingAs($this->admin->fresh())->get(route('invoices.create'))
        ->assertInertia(fn (Assert $page) => $page->where('defaultDesign', $design));
    $sample = $this->postJson(route('invoices.preview'), ['sample' => true])->assertOk()->json('html');
    expect($sample)->toContain('<body class="ledger">', '#174865', '#762328');

    $task = $this->task->replicate();
    $task->number = 2;
    $task->save();
    $second = ['tasks' => [$task->id], 'type' => 'fixed_amount', 'fixed_amount' => 1200] + invoicePayload('INV-NEXT');
    $this->post(route('invoices.store'), $second)->assertRedirect(route('invoices.index'));
    $next = Invoice::whereNumber('INV-NEXT')->sole();
    expect($next->design())->toBe($design);

    $this->put(route('invoices.update', $next), ['primary_color' => '#332211'] + $second)
        ->assertRedirect(route('invoices.index'));
    $this->put(route('invoices.update', $invoice), ['note' => 'Revised'] + $first)
        ->assertRedirect(route('invoices.index'));
    expect($invoice->refresh()->design())->toBe($design)
        ->and($this->admin->fresh()->defaultInvoiceDesign())->toMatchArray(['primary_color' => '#332211'] + $design);
});

it('renders the saved design and keeps the original PDF until edits are submitted', function () {
    Storage::fake('invoices');
    View::composer('invoices::templates.default', function ($view) use (&$pdf) {
        $pdf = $view->getData()['invoice'];
    });
    $design = ['template' => 'modern', 'primary_color' => '#173325', 'secondary_color' => '#ffaa00'];
    $payload = $design + invoicePayload('INV-DESIGN');
    $this->post(route('invoices.store'), $payload)->assertRedirect(route('invoices.index'));
    $invoice = Invoice::sole();
    $original = Storage::disk('invoices')->get($invoice->filename);
    expect($original)->toStartWith('%PDF')
        ->and($invoice->only(array_keys($design)))->toBe($design)
        ->and($pdf->getCustomData())->toMatchArray($design);
    $this->get(route('invoices.edit', $invoice))->assertInertia(fn (Assert $page) => $page
        ->where('invoice.template', 'modern')
        ->where('invoice.primary_color', '#173325')
        ->where('invoice.secondary_color', '#ffaa00'));

    $payload['template'] = 'studio';
    $payload['secondary_color'] = '#000000';
    $preview = $this->postJson(route('invoices.preview', $invoice), $payload)->assertOk()->json('html');
    expect($preview)->toContain('<body class="studio">', '#000000')
        ->and($invoice->refresh()->template)->toBe('modern')
        ->and($this->admin->fresh()->defaultInvoiceDesign())->toMatchArray($design)
        ->and(Storage::disk('invoices')->get($invoice->filename))->toBe($original);

    $this->put(route('invoices.update', $invoice), $payload)->assertRedirect(route('invoices.index'));
    expect($invoice->refresh()->template)->toBe('studio')
        ->and($invoice->secondary_color)->toBe('#000000')
        ->and($this->admin->fresh()->defaultInvoiceDesign())->toMatchArray($invoice->design())
        ->and($pdf->getCustomData()['template'])->toBe('studio')
        ->and(Storage::disk('invoices')->get($invoice->filename))->not->toBe($original);
});

it('validates template names and both colors for preview and save', function () {
    $invalid = ['template' => '../default', 'primary_color' => '#fff', 'secondary_color' => '#000000;'];
    foreach (['invoices.preview', 'invoices.store'] as $route) {
        $this->postJson(route($route), $invalid + invoicePayload('INVALID'))
            ->assertJsonValidationErrors(array_keys($invalid));
    }
    $this->postJson(route('invoices.preview'), ['sample' => true] + $invalid)
        ->assertJsonValidationErrors(array_keys($invalid));
    $this->postJson(route('invoices.store'), ['sample' => true])->assertJsonValidationErrors('tasks');
});

it('requires invoice and project access before previewing a draft', function () {
    Storage::fake('invoices');
    $payload = invoicePayload('INV-PRIVATE');
    $this->post(route('invoices.store'), $payload)->assertRedirect();
    $invoice = Invoice::sole();
    $user = User::factory()->create();
    $this->actingAs($user);
    $this->postJson(route('invoices.preview'), ['sample' => true])->assertForbidden();
    $user->givePermissionTo('create invoice');
    $this->postJson(route('invoices.preview', $invoice), $payload)->assertForbidden();
    $user->givePermissionTo('edit invoice');
    resetPermissionServiceCache();
    $this->postJson(route('invoices.preview', $invoice), $payload)->assertForbidden();
    $this->postJson(route('invoices.preview'), $payload)->assertForbidden();
});

it('tags invoice headings and item columns and repeats payment context across PDF pages', function () {
    $pdf = InvoiceService::sample(Invoice::DEFAULT_DESIGN);
    for ($index = 0; $index < 30; $index++) {
        $pdf->addItem(clone $pdf->items->first());
    }

    $pdf->render();
    expect($pdf->output)->toContain('/Lang (en)', '/Marked true', '/StructTreeRoot', '/ParentTree',
        '/S /H1 ', '/S /Table ', '/S /TR ', '/S /TH ', '/Scope /Column', '/S /TD ');

    $objects = $pdf->pdf->getDomPDF()->getCanvas()->get_cpdf()->objects;
    $pages = collect($objects)->filter(fn ($object) => isset($object['onPage']))->values();
    expect($pages->count())->toBeGreaterThan(1);
    foreach ($pages as $index => $page) {
        $stream = $page['c'];
        expect($stream)->toContain('/MCID 0', mb_convert_encoding('Northline Studio', 'UTF-16BE'),
            mb_convert_encoding('INV-0042', 'UTF-16BE'), mb_convert_encoding('Due '.$pdf->getPayUntilDate(), 'UTF-16BE'),
            mb_convert_encoding('Page '.($index + 1).' / '.$pages->count(), 'UTF-16BE'))
            ->and(substr_count($stream, 'EMC'))->toBe(substr_count($stream, 'BDC') + substr_count($stream, 'BMC'));
    }
});

it('keeps project rows together and identifies continuation pages', function (string $template) {
    $pdf = InvoiceService::sample(['template' => $template, 'show_project' => true] + Invoice::DEFAULT_DESIGN);
    $item = $pdf->items->first();
    $pdf->items = collect();
    foreach (['Storefront', 'Operations'] as $project) {
        for ($i = 0; $i < 5; $i++) {
            $row = clone $item;
            $row->projectName = $project;
            $row->title('Customer research and usability testing');
            $pdf->addItem($row);
        }
    }

    $canvas = $pdf->render()->pdf->getDomPDF()->getCanvas();
    $pages = collect($canvas->get_cpdf()->objects)->whereNotNull('onPage')->pluck('c');
    expect($pages)->toHaveCount(2)
        ->and(substr_count($pages[0], mb_convert_encoding('Storefront', 'UTF-16BE')))->toBe(5)
        ->and(substr_count($pages[1], mb_convert_encoding('Operations', 'UTF-16BE')))->toBe(5)
        ->and($pages[1])->toContain(mb_convert_encoding('Page 2 / 2', 'UTF-16BE'));
})->with(Invoice::TEMPLATES);

it('keeps a long invoice reference intact in a wrapped footer', function () {
    $number = str_repeat('W', 115);
    $pdf = InvoiceService::sample(Invoice::DEFAULT_DESIGN)->series($number);
    $lines = $pdf->footerLines();
    expect(array_shift($lines))->toBe('Northline Studio')
        ->and(implode('', $lines))->toBe($number);
    $ledger = InvoiceService::sample(['template' => 'ledger'] + Invoice::DEFAULT_DESIGN)->series($number);
    expect($ledger->calculate()->toHtml()->render())->toContain('colspan="2"', $number);
});
