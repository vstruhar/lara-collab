<?php

use App\Models\ClientCompany;
use App\Models\Project;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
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
    ] = createProjectWithTask();
});

it('lists and opens the project forms', function () {
    $this->get(route('projects.index'))
        ->assertOk()
        ->assertSee('Acme Website')
        ->assertInertia(fn (Assert $page) => $page->component('Projects/Index'));

    $this->get(route('projects.create'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('Projects/Form')
            ->where('workflowDefaults.mcp_done_group_id', 'Done')
            ->where('dropdowns.groups.4.name', 'Done'));

    $this->get(route('projects.edit', $this->project))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('Projects/Form'));
});

it('keeps project access reasons and roles distinct across the project list', function () {
    $client = User::factory()->create()->assignRole('client');
    $member = User::factory()->create()->assignRole('developer');
    $this->company->clients()->attach($client);
    $this->project->users()->attach([$client->id, $member->id]);
    $other = createProjectWithTask();

    $projects = collect($this->get(route('projects.index'))->assertOk()->inertiaProps('items'))->keyBy('id');
    $users = collect($projects[$this->project->id]['users_with_access'])->keyBy('id');

    expect($users)->toHaveCount(3)
        ->and($users[$client->id]['reason'])->toBe('company owner')
        ->and($users[$member->id]['reason'])->toBe('given access')
        ->and($users[$member->id]['roles'][0]['name'])->toBe('developer')
        ->and(array_column($projects[$other['project']->id]['users_with_access'], 'id'))->toBe([$this->admin->id]);
});

it('filters directly shared projects by name for non-admins', function () {
    $member = User::factory()->create();
    $member->assignRole('developer');
    $this->project->users()->attach($member);
    $other = Project::create(['name' => 'Mobile app', 'client_company_id' => $this->company->id]);
    $other->users()->attach($member);

    $this->actingAs($member)->get(route('projects.index', ['search' => 'Website']))
        ->assertInertia(fn (Assert $page) => $page
            ->has('items', 1)
            ->where('items.0.id', $this->project->id));
});

it('offers only accessible active projects in global search', function () {
    $member = User::factory()->create();
    $member->assignRole('client');
    $member->clientCompanies()->attach($this->company);
    $other = ClientCompany::create(['name' => 'Other company']);
    $shared = Project::create(['name' => 'App', 'client_company_id' => $other->id]);
    $shared->users()->attach($member);
    $private = Project::create(['name' => 'Internal', 'client_company_id' => $other->id]);
    Project::create(['name' => 'Archived', 'client_company_id' => $this->company->id])->archive();

    $url = route('dropdown.values', ['projects' => true]);
    $visible = [
        ['id' => $this->project->id, 'name' => 'Acme Website'],
        ['id' => $shared->id, 'name' => 'App'],
    ];

    $this->getJson($url)->assertExactJson(['projects' => [
        ...$visible,
        ['id' => $private->id, 'name' => 'Internal'],
    ]]);
    $this->actingAs($member)->getJson($url)->assertExactJson(['projects' => $visible]);
});

it('requires both project list and task board permissions for global project search', function (string $permission) {
    $member = User::factory()->create();
    $member->givePermissionTo($permission);
    $this->project->users()->attach($member);

    $this->actingAs($member)->getJson(route('dropdown.values', ['projects' => true]))
        ->assertForbidden();
})->with(['view projects', 'view tasks']);

it('creates a project with the default task groups', function () {
    $this->post(route('projects.store'), [
        'name' => 'New Website',
        'icon' => '#228be6',
        'description' => 'Marketing site',
        'default_pricing_type' => 'hourly',
        'client_company_id' => $this->company->id,
        'rate' => 50,
        'budget_hours' => 120,
        'budget_amount' => 6000.05,
        'users' => [],
    ])->assertRedirect(route('projects.index'))
        ->assertSessionHas('flash.type', 'success');

    $project = Project::where('name', 'New Website')->first();

    expect($project)->not->toBeNull()
        ->and($project->icon_color)->toBe('#228be6')
        ->and($project->rate)->toBe(5000)
        ->and($project->budget_amount)->toBe(600005)
        ->and((float) $project->budget_hours)->toBe(120.0)
        ->and($project->taskGroups()->findOrFail($project->mcp_work_group_id)->name)->toBe('In progress')
        ->and($project->taskGroups()->findOrFail($project->mcp_review_group_id)->name)->toBe('QA')
        ->and($project->taskGroups()->findOrFail($project->mcp_done_group_id)->name)->toBe('Done')
        ->and($project->taskGroups()->pluck('name')->all())->toEqualCanonicalizing([
            'Backlog',
            'Todo',
            'In progress',
            'QA',
            'Done',
            'Deployed',
        ]);
});

it('maps selected starter columns to the new project and respects cleared selections', function () {
    $fields = [
        'name' => 'New Website',
        'default_pricing_type' => 'hourly',
        'client_company_id' => $this->company->id,
        'users' => [],
        'mcp_work_group_id' => 'Todo',
        'mcp_review_group_id' => null,
        'mcp_done_group_id' => 'Deployed',
    ];
    $this->postJson(route('projects.store'), ['mcp_done_group_id' => 'Unknown'] + $fields)
        ->assertUnprocessable()->assertJsonValidationErrors('mcp_done_group_id');
    $this->post(route('projects.store'), $fields)->assertSessionHasNoErrors();

    $project = Project::where('name', 'New Website')->firstOrFail();
    $groups = $project->taskGroups()->pluck('id', 'name');
    expect($project->mcp_work_group_id)->toBe($groups['Todo'])
        ->and($project->mcp_review_group_id)->toBeNull()
        ->and($project->mcp_done_group_id)->toBe($groups['Deployed']);
});

it('updates a project', function () {
    $this->put(route('projects.update', $this->project), [
        'name' => 'Acme Website v2',
        'description' => 'Updated',
        'default_pricing_type' => 'hourly',
        'client_company_id' => $this->company->id,
        'rate' => 75,
        'users' => [$this->admin->id],
    ])->assertRedirect(route('projects.index'))
        ->assertSessionHas('flash.type', 'success');

    $project = $this->project->fresh();

    expect($project->name)->toBe('Acme Website v2')
        ->and($project->rate)->toBe(7500)
        ->and($project->users()->pluck('users.id')->all())->toBe([$this->admin->id]);
});

it('previews the saved icon on both project lists and replaces it only when requested', function () {
    $disk = Storage::fake('public');
    $fields = [
        'name' => 'Design',
        'default_pricing_type' => 'hourly',
        'client_company_id' => $this->company->id,
    ];
    $this->post(route('projects.store'), [
        ...$fields, 'icon' => UploadedFile::fake()->image('brand.jpg', 640, 320),
    ])->assertSessionHasNoErrors();

    $project = Project::where('name', 'Design')->sole();
    $path = $project->icon_path;
    $disk->assertExists($path);
    expect(getimagesize($disk->path($path)))->toMatchArray([160, 80, IMAGETYPE_PNG]);
    $this->get(route('projects.edit', $project))->assertInertia(fn (Assert $page) => $page->where('item.icon_path', $path));
    $this->get(route('projects.index'))->assertInertia(fn (Assert $page) => $page->where('items.1.icon_path', $path));
    $this->get(route('dashboard'))->assertInertia(fn (Assert $page) => $page->where('projects.1.icon_path', $path));

    $url = route('projects.update', $project);
    $project->users()->attach($this->admin);
    $this->put($url, [...$fields, 'icon' => null])->assertSessionHasNoErrors();
    expect($project->refresh()->icon_path)->toBe($path)
        ->and($project->users->modelKeys())->toBe([$this->admin->id]);

    $this->post($url, [
        ...$fields, '_method' => 'put', 'icon' => UploadedFile::fake()->image('new.png'), 'users' => '',
    ])->assertSessionHasNoErrors();
    $replacement = $project->refresh()->icon_path;
    $disk->assertMissing($path);
    $disk->assertExists($replacement);
    expect($project->users)->toBeEmpty();

    $this->put($url, [...$fields, 'icon' => '#fa5252'])->assertSessionHasNoErrors();
    $disk->assertMissing($replacement);
    expect($project->refresh()->icon_color)->toBe('#fa5252')
        ->and($project->icon_path)->toBeNull();
});

it('rejects invalid project colors, file paths, non-images and oversized icons', function () {
    Storage::fake('public');
    foreach (['#invalid', 'project-icons/other.png', UploadedFile::fake()->create('notes.pdf'),
        UploadedFile::fake()->image('large.png')->size(2049)] as $icon) {
        $this->post(route('projects.update', $this->project), [
            '_method' => 'put',
            'name' => $this->project->name,
            'default_pricing_type' => 'hourly',
            'client_company_id' => $this->company->id,
            'icon' => $icon,
        ])->assertSessionHasErrors('icon');
    }
    expect(Storage::disk('public')->allFiles())->toBeEmpty();
});

it('archives and restores a project', function () {
    $this->from(route('projects.index'))
        ->delete(route('projects.destroy', $this->project))
        ->assertRedirect(route('projects.index'))
        ->assertSessionHas('flash.title', 'Project archived');

    expect(Project::withArchived()->find($this->project->id)->archived_at)->not->toBeNull();

    $this->from(route('projects.index'))
        ->post(route('projects.restore', $this->project->id))
        ->assertRedirect(route('projects.index'))
        ->assertSessionHas('flash.title', 'Project restored');

    expect(Project::find($this->project->id))->not->toBeNull();
});

it('toggles a project favorite', function () {
    $this->from(route('projects.index'))
        ->put(route('projects.favorite.toggle', $this->project))
        ->assertRedirect(route('projects.index'));

    expect($this->admin->fresh()->hasFavorited($this->project))->toBeTrue();
});

it('replaces project user access', function () {
    $member = User::factory()->create();

    $this->from(route('projects.edit', $this->project))
        ->post(route('projects.user_access', $this->project), [
            'users' => [$member->id],
            'clients' => [],
        ])->assertRedirect(route('projects.edit', $this->project));

    expect($this->project->users()->pluck('users.id')->all())->toBe([$member->id]);
});

it('prevents a manager outside the project from viewing, sharing or changing its work', function () {
    $manager = User::factory()->create()->assignRole('manager');
    $task = $this->project->tasks()->sole();
    $params = [$this->project, $task];
    $this->actingAs($manager);

    $this->getJson(route('projects.tasks', $this->project))->assertForbidden();
    $this->getJson(route('projects.notes', $this->project))->assertForbidden();
    $this->getJson(route('projects.tasks.comments', $params))->assertForbidden();
    $this->putJson(route('projects.favorite.toggle', $this->project))->assertForbidden();
    $this->postJson(route('projects.user_access', $this->project), ['users' => [$manager->id]])->assertForbidden();
    $this->putJson(route('projects.tasks.update', $params), ['name' => 'Changed'])->assertForbidden();
    $this->postJson(route('projects.tasks.complete', $params), ['completed' => true])->assertForbidden();
    $this->deleteJson(route('projects.tasks.destroy', $params))->assertForbidden();
    $this->deleteJson(route('projects.destroy', $this->project))->assertForbidden();

    expect($this->project->users()->count())->toBe(0)
        ->and($this->project->refresh()->archived_at)->toBeNull()
        ->and($task->refresh()->archived_at)->toBeNull()
        ->and($task->completed_at)->toBeNull()
        ->and($task->name)->toBe('Homepage');
});

it('lets administrators inspect an archived board without reopening it for members', function () {
    $member = User::factory()->create()->assignRole('developer');
    $this->project->users()->attach($member);
    $this->project->archive();
    $url = route('projects.tasks', $this->project);

    $this->get($url)->assertOk()->assertSee('Homepage');
    $this->actingAs($member)->getJson($url)->assertNotFound();
});

it('keeps task work, files, subscribers, notes and invoices connected to the right project', function () {
    $task = $this->project->tasks()->sole();
    $other = createProjectWithTask();
    $member = User::factory()->create()->assignRole('developer');
    $task->subscribedUsers()->attach($member);
    $log = $task->timeLogs()->create(['minutes' => 17, 'user_id' => $member->id]);
    $file = $task->attachments()->make([
        'name' => 'notes.txt', 'type' => 'text/plain', 'size' => 7, 'user_id' => $member->id, 'path' => 'tasks/notes.txt',
    ]);
    expect($file->url)->toBeNull();
    $file->save();
    $note = $this->project->notes()->create(['title' => 'Kickoff']);
    $invoice = $this->company->invoices()->create([
        'created_by_user_id' => $this->admin->id, 'type' => 'fixed_amount',
        'status' => 'new', 'amount' => 2000, 'number' => 'INV-1',
    ]);
    $invoice->tasks()->save($task);

    expect($member->subscribedToTasks->modelKeys())->toBe([$task->id])
        ->and($note->project->is($this->project))->toBeTrue()
        ->and($log->task->taskGroup->project->is($this->project))->toBeTrue()
        ->and($file->user->is($member))->toBeTrue()
        ->and($file->task->invoice->is($invoice))->toBeTrue()
        ->and($other['company']->invoices)->toBeEmpty();
});

it('tracks hours and billable charges without multiplying fixed prices or sharing budgets with clients', function () {
    $fields = [
        'name' => $this->project->name,
        'client_company_id' => $this->company->id,
        'default_pricing_type' => 'hourly',
        'users' => [],
        'rate' => 50,
        'budget_amount' => 95.25,
        'budget_hours' => 2.5,
    ];
    $this->put(route('projects.update', $this->project), $fields)->assertSessionHasNoErrors();
    $task = $this->project->tasks()->first();
    $task->timeLogs()->create(['user_id' => $this->admin->id, 'minutes' => 91]);
    $fixed = $task->replicate();
    $fixed->fill(['number' => 2, 'pricing_type' => 'fixed', 'fixed_price' => 3000])->save();
    foreach ([20, 30] as $minutes) {
        $fixed->timeLogs()->create(['user_id' => $this->admin->id, 'minutes' => $minutes]);
    }
    $fixed->archive();
    $this->get(route('projects.index'))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('items.0.budget.hours', 2.5)->where('items.0.budget.minutes', 141)
        ->where('items.0.budget.amount', 9525)->where('items.0.budget.charges', 10600));
    $this->get(route('projects.edit', $this->project))->assertInertia(fn (Assert $page) => $page
        ->where('item.budget_amount', 9525));
    $this->putJson(route('projects.update', $this->project), ['budget_hours' => -1, 'budget_amount' => 0] + $fields)
        ->assertJsonValidationErrors(['budget_hours', 'budget_amount']);

    $client = User::factory()->create()->assignRole('client');
    $client->clientCompanies()->attach($this->company);
    $this->actingAs($client)->get(route('projects.index'))->assertInertia(fn (Assert $page) => $page
        ->has('items', 1)->missing('items.0.budget'));
    $this->get(route('projects.tasks', $this->project))->assertInertia(fn (Assert $page) => $page
        ->missing('project.budget_amount')->missing('project.budget_hours'));
});
