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

it('requires permission for each report', function (string $name) {
    $this->actingAs(User::factory()->create())
        ->getJson(route($name))
        ->assertForbidden();
})->with(['reports.logged-time.sum', 'reports.logged-time.daily', 'reports.fixed-price.sum']);
