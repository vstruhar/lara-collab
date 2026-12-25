<?php

use App\Models\OwnerCompany;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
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

    $this->task->update([
        'assigned_to_user_id' => $this->admin->id,
        'pricing_type' => 'fixed',
        'fixed_price' => 2500,
        'completed_at' => now(),
        'billable' => true,
    ]);

    $this->task->timeLogs()->create([
        'user_id' => $this->admin->id,
        'minutes' => 90,
    ]);
});

it('omits running timers from both logged time reports until stopped', function () {
    $this->task->timeLogs()->delete();
    $this->task->timeLogs()->create(['user_id' => $this->admin->id, 'timer_start' => now()->timestamp]);
    $this->get(route('reports.logged-time.sum'))->assertInertia(fn (Assert $page) => $page->has('projects', 0));
    $this->get(route('reports.logged-time.daily'))->assertInertia(fn (Assert $page) => $page
        ->has('users', 0)->has('items', 0));
});

it('includes unassigned fixed work in the total without attributing it to a user', function () {
    $this->task->update(['assigned_to_user_id' => null]);
    $this->get(route('reports.fixed-price.sum'))->assertInertia(fn (Assert $page) => $page
        ->has('users', 1)->where('users.0.user_id', null)
        ->where('users.0.user_name', 'Unassigned')
        ->where('users.0.total_fixed_price', fn ($value) => (int) $value === 2500));
    $this->get(route('reports.fixed-price.sum', ['users' => [$this->admin->id]]))
        ->assertInertia(fn (Assert $page) => $page->has('users', 0));
});

it('shows the logged time sum report', function () {
    $this->get(route('reports.logged-time.sum'))
        ->assertOk()
        ->assertSee('Acme Website')
        ->assertInertia(fn (Assert $page) => $page->component('Reports/LoggedTimeSum'));
});

it('shows the daily logged time report', function () {
    $this->admin->update(['name' => "Pat O'Reilly"]);
    $this->get(route('reports.logged-time.daily'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('Reports/DailyLoggedTime')
            ->where('users.0.user_name', $this->admin->name));
});

it('shows the fixed price sum report', function () {
    $this->admin->update(['name' => "Pat O'Reilly"]);
    $this->get(route('reports.fixed-price.sum'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('Reports/FixedPriceSum')
            ->where('users.0.user_name', $this->admin->name));
});

it('keeps logged minutes and rates with the person who logged them', function () {
    $this->admin->update(['name' => 'Anya', 'rate' => 6500]);
    $user = User::factory()->create(['name' => 'Ben', 'rate' => 3000]);
    foreach ([11, 37] as $minutes) {
        $this->task->timeLogs()->create(['user_id' => $user->id, 'minutes' => $minutes]);
    }

    $this->get(route('reports.logged-time.sum'))->assertInertia(fn (Assert $page) => $page
        ->has('projects', 1)
        ->has('projects.0', 2)
        ->where('projects.0.0.user_id', $this->admin->id)
        ->where('projects.0.0.user_rate', 6500)
        ->where('projects.0.0.total_minutes', fn ($n) => (int) $n === 90)
        ->where('projects.0.1.user_id', $user->id)
        ->where('projects.0.1.user_rate', 3000)
        ->where('projects.0.1.total_minutes', fn ($n) => (int) $n === 48));
});

it('orders days chronologically and includes both boundary dates', function () {
    $user = User::factory()->create();
    foreach (['2025-12-31 00:00:00', '2026-01-02 23:59:59', '2026-01-03 00:00:00'] as $date) {
        DB::table('time_logs')->insert([
            'task_id' => $this->task->id, 'user_id' => $user->id, 'minutes' => 25, 'created_at' => $date,
        ]);
    }

    $this->get(route('reports.logged-time.daily', [
        'users' => [$user->id],
        'dateRange' => ['2025-12-31', '2026-01-02'],
    ]))->assertInertia(fn (Assert $page) => $page
        ->where('items', fn ($items) => $items->keys()->all() === ['2025-12-31', '2026-01-02'])
        ->where("items.2026-01-02.{$user->id}", fn ($n) => (int) $n === 25)
        ->has('users', 1));
});

it('keeps fixed prices in separate currencies for the same person', function () {
    $other = createProjectWithTask();
    $eur = DB::table('currencies')->insertGetId(['code' => 'EUR', 'name' => 'Euro', 'symbol' => '€', 'decimals' => 2]);
    $other['company']->update(['currency_id' => $eur]);
    $other['task']->update([
        'assigned_to_user_id' => $this->admin->id,
        'pricing_type' => 'fixed',
        'fixed_price' => 7000,
        'completed_at' => now(),
        'billable' => true,
    ]);

    $this->get(route('reports.fixed-price.sum'))->assertInertia(fn (Assert $page) => $page
        ->has('users', 2)
        ->where('users.0.currency', 'EUR')
        ->where('users.0.total_fixed_price', fn ($n) => (int) $n === 7000)
        ->where('users.1.currency', 'USD')
        ->where('users.1.total_fixed_price', fn ($n) => (int) $n === 2500));
});

it('filters incomplete non-billable work by user and project', function (string $report, string $result) {
    $this->task->update(['completed_at' => null, 'billable' => false]);
    $filters = [
        'projects' => [$this->project->id], 'users' => [$this->admin->id],
        'completed' => 'false', 'billable' => 'false',
    ];

    $this->get(route($report, $filters))->assertInertia(fn (Assert $page) => $page
        ->where('filters.completed', false)
        ->where('filters.billable', false)
        ->has($result, 1));

    $this->get(route($report, ['projects' => [0]] + $filters))
        ->assertInertia(fn (Assert $page) => $page->has($result, 0));
})->with([
    ['reports.logged-time.sum', 'projects'],
    ['reports.logged-time.daily', 'items'],
    ['reports.fixed-price.sum', 'users'],
]);

it('limits report data and project options to accessible projects', function (string $report, string $result) {
    $manager = User::factory()->create()->assignRole('manager');
    $this->actingAs($manager);
    foreach ([[], ['projects' => [$this->project->id]]] as $filters) {
        $this->get(route($report, $filters))->assertInertia(fn (Assert $page) => $page
            ->has($result, 0)->has('dropdowns.projects', 0));
    }

    $this->project->users()->attach($manager);
    $this->get(route($report))->assertInertia(fn (Assert $page) => $page
        ->has($result, 1)->has('dropdowns.projects', 1)
        ->where('dropdowns.projects.0.value', (string) $this->project->id));
})->with([
    ['reports.logged-time.sum', 'projects'],
    ['reports.logged-time.daily', 'items'],
    ['reports.fixed-price.sum', 'users'],
]);

it('keeps logged time visible without disclosing user rates', function () {
    $manager = User::factory()->create()->assignRole('manager');
    $this->project->users()->attach($manager);
    $this->actingAs($manager)->get(route('reports.logged-time.sum'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('projects.0.0.user_id', $this->admin->id)
            ->where('projects.0.0.total_minutes', fn ($n) => (int) $n === 90)
            ->missing('projects.0.0.user_rate'));

    $manager->givePermissionTo('view user rate');
    $this->get(route('reports.logged-time.sum'))->assertInertia(fn (Assert $page) => $page
        ->where('projects.0.0.user_rate', $this->admin->rate));
});

it('respects client task visibility within a company project', function () {
    $client = User::factory()->create()->assignRole('client')->givePermissionTo('view logged time sum report');
    $this->company->clients()->attach($client);
    $this->actingAs($client)->get(route('reports.logged-time.sum'))
        ->assertInertia(fn (Assert $page) => $page->has('projects', 1));

    $this->task->update(['hidden_from_clients' => true]);
    $this->get(route('reports.logged-time.sum'))
        ->assertInertia(fn (Assert $page) => $page->has('projects', 0)->has('dropdowns.projects', 1));
});

it('retains archived project history for admins only', function () {
    $manager = User::factory()->create()->assignRole('manager');
    $this->project->users()->attach($manager);
    $this->project->archive();

    $this->get(route('reports.logged-time.sum'))
        ->assertInertia(fn (Assert $page) => $page->has('projects', 1));
    $this->actingAs($manager)->get(route('reports.logged-time.sum'))
        ->assertInertia(fn (Assert $page) => $page->has('projects', 0));
});

it('requires permission for each report', function (string $name) {
    $this->actingAs(User::factory()->create())
        ->getJson(route($name))
        ->assertForbidden();
})->with(['reports.logged-time.sum', 'reports.logged-time.daily', 'reports.fixed-price.sum']);

it('estimates eligible work at project rates and opens a scoped invoice draft', function () {
    $this->project->update(['rate' => 8000]);
    $hourly = $this->task->replicate();
    $hourly->fill(['number' => 2, 'pricing_type' => 'hourly', 'fixed_price' => null])->save();
    $hourly->timeLogs()->create(['user_id' => $this->admin->id, 'minutes' => 90]);
    foreach ([['billable' => false], ['completed_at' => null]] as $index => $values) {
        $this->task->replicate()->fill(['number' => 3 + $index] + $values)->save();
    }
    $this->get(route('reports.unbilled'))->assertInertia(fn (Assert $page) => $page
        ->has('projects', 1)->where('projects.0.tasks', 2)->where('projects.0.estimate', 14500));
    $url = route('invoices.create', ['project' => $this->project->id]);
    $this->get($url)->assertInertia(fn (Assert $page) => $page
        ->where('selectedProjects', [$this->project->id])->has('projectTasks.0.tasks', 2));
    $client = User::factory()->create()->assignRole('client');
    $this->actingAs($client)->get(route('reports.unbilled'))->assertForbidden();
    $client->givePermissionTo(['view invoices', 'create invoice']);
    $this->get($url)->assertForbidden();
    $this->company->clients()->attach($client);
    $hourly->update(['hidden_from_clients' => true]);
    $this->get(route('reports.unbilled'))->assertInertia(fn (Assert $page) => $page
        ->where('projects.0.estimate', 2500));
});

it('uses the selected work date in both time reports', function () {
    $this->task->timeLogs()->update(['work_date' => '2025-01-02']);
    $params = ['dateRange' => ['2025-01-02', '2025-01-02']];
    $this->get(route('reports.logged-time.daily', $params))->assertInertia(fn (Assert $page) => $page
        ->where("items.2025-01-02.{$this->admin->id}", fn ($n) => (int) $n === 90));
    $this->get(route('reports.logged-time.sum', $params))->assertInertia(fn (Assert $page) => $page
        ->where('projects.0.0.total_minutes', fn ($n) => (int) $n === 90));
});

it('compares each task estimate once against matching time across contributors', function () {
    $this->task->update(['estimation' => 2]);
    $this->task->timeLogs()->create(['user_id' => User::factory()->create()->id, 'minutes' => 45]);
    $key = 'estimates.'.$this->project->id;

    foreach ([135 => [], 90 => ['users' => [$this->admin->id]]] as $minutes => $query) {
        $this->get(route('reports.logged-time.sum', $query))->assertInertia(fn (Assert $page) => $page
            ->has($key, 1)
            ->where("$key.0.estimation", fn ($n) => (float) $n === 2.0)
            ->where("$key.0.total_minutes", fn ($n) => (int) $n === $minutes));
    }

    $this->actingAs(User::factory()->create()->assignRole('manager'))
        ->get(route('reports.logged-time.sum'))->assertInertia(fn (Assert $page) => $page->has('estimates', 0));
});
