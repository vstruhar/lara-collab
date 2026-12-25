<?php

use App\Events\DashboardUpdated;
use App\Models\TaskPriority;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Inertia\Testing\AssertableInertia as Assert;

uses(RefreshDatabase::class);

beforeEach(function () {
    resetPermissionServiceCache();
    seedAccessControl();
    createOwnerCompany();
    $this->admin = createAdmin();
    $this->actingAs($this->admin);

    [
        'project' => $this->project,
        'task' => $this->task,
    ] = createProjectWithTask();
});

it('shows the dashboard with an overdue task', function () {
    $this->task->update([
        'assigned_to_user_id' => $this->admin->id,
        'due_on' => now()->subDay()->toDateString(),
    ]);

    $this->get(route('dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Dashboard/Index')
            ->has('projects', 1)
            ->has('overdueTasks', 1)
            ->has('recentlyAssignedTasks')
            ->has('recentComments'));
});

it('orders open dashboard assignments by deadline and puts undated tasks last', function () {
    $this->task->update(['assigned_to_user_id' => $this->admin->id, 'due_on' => null]);

    foreach ([today()->addDay(), today()->subDay(), today(), today()->subDay(), today()] as $index => $due) {
        $task = $this->task->replicate();
        $task->number = $index + 2;
        $task->due_on = $due;
        if ($index === 3) {
            $task->completed_at = now();
        }
        if ($index === 4) {
            $task->assigned_to_user_id = null;
        }
        $task->save();
    }

    $this->get(route('dashboard'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('overdueTasks', fn ($tasks) => $tasks->pluck('number')->all() === [3])
            ->where('remainingTasks', fn ($tasks) => $tasks->pluck('number')->all() === [4, 2, 1]));
});

it('shows tasks assigned to the current user', function () {
    $this->task->update(['assigned_to_user_id' => $this->admin->id]);

    $this->get(route('my-work.tasks.index'))
        ->assertOk()
        ->assertSee('Homepage')
        ->assertInertia(fn (Assert $page) => $page->component('MyWork/Tasks/Index'));
});

it('lists an assigned parent once without fetching hourly billing details', function () {
    $this->task->update(['assigned_to_user_id' => $this->admin->id]);
    $this->task->timeLogs()->create(['user_id' => $this->admin->id, 'minutes' => 25]);
    foreach (['One', 'Two'] as $index => $name) {
        $this->task->addSubtask(['name' => $name, 'assigned_to_user_id' => $this->admin->id, 'order_column' => $index]);
    }

    $this->get(route('my-work.tasks.index', ['sort' => ['priority' => 'asc']]))
        ->assertInertia(fn (Assert $page) => $page
            ->has('projects.0.tasks', 1)
            ->has('projects.0.tasks.0.subtasks', 2)
            ->missing('projects.0.tasks.0.time_logs')
            ->missing('projects.0.tasks.0.project')
            ->missing('projects.0.tasks.0.description'));
});

it('previews the newest visible comments and expands the same feed on demand', function () {
    $client = User::factory()->create()->assignRole('client');
    $this->project->users()->attach($client);
    $this->task->update(['assigned_to_user_id' => $client->id]);
    foreach (range(1, 5) as $index) {
        $this->task->comments()->create([
            'user_id' => $this->admin->id, 'content' => "Reply $index", 'internal' => $index === 5,
        ]);
    }

    $this->actingAs($client)->get(route('dashboard'))->assertInertia(fn (Assert $page) => $page
        ->has('recentComments', 3)
        ->where('recentComments.0.total', 4)
        ->where('recentComments.0.content', 'Reply 4'));
    $this->get(route('dashboard', ['comments' => 'all']))->assertInertia(fn (Assert $page) => $page
        ->has('recentComments', 4)
        ->where('recentComments.3.content', 'Reply 1'));
});

it('shows the activity feed', function () {
    $this->get(route('my-work.activity.index'))
        ->assertOk()
        ->assertSee('Homepage')
        ->assertInertia(fn (Assert $page) => $page->component('MyWork/Activity/Index'));
});

it('returns the parent task for comments and no task for project updates', function () {
    $this->task->comments()->create(['user_id' => $this->admin->id, 'content' => 'First']);
    $this->task->comments()->create([
        'user_id' => $this->admin->id,
        'content' => '<p>Review <strong>copy</strong> &amp; layout</p><p>Ready?</p>',
    ]);
    createProjectWithTask();

    $this->get(route('my-work.activity.index', ['project' => $this->project->id]))
        ->assertInertia(fn (Assert $page) => $page
            ->has('activities', 4)
            ->where('activities.0.type', 'comments')
            ->where('activities.0.user.name', $this->admin->name)
            ->missing('activities.0.user.email')
            ->where('activities.0.comment', 'Review copy & layout Ready?')
            ->where('activities.0.task.id', $this->task->id)
            ->where('activities.2.type', 'tasks')
            ->where('activities.2.task.number', $this->task->number)
            ->where('activities.3.type', 'projects')
            ->where('activities.3.project.id', $this->project->id)
            ->where('activities.3.task', null));
});

it('keeps archived task events readable without a broken task link', function () {
    $this->task->archive();

    $this->get(route('my-work.activity.index'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('activities.0.title', 'Task was archived')
            ->where('activities.0.task', null)
            ->where('activities.0.project.id', $this->project->id));
});

it('returns the requested dropdown values', function () {
    $this->getJson(route('dropdown.values', [
        'users' => true,
        'clients' => true,
        'mentionProjectUsers' => true,
        'projectId' => $this->project->id,
    ]))
        ->assertOk()
        ->assertJsonFragment(['label' => $this->admin->name])
        ->assertJsonPath('mentionProjectUsers.0', $this->admin->name)
        ->assertJsonStructure(['users', 'clients', 'mentionProjectUsers']);
});

it('shows the ten newest assignments first on the dashboard', function () {
    $this->task->update(['assigned_to_user_id' => $this->admin->id]);
    $this->task->updateQuietly(['assigned_at' => now()->subDay()]);

    foreach (range(2, 11) as $number) {
        $task = $this->task->replicate();
        $task->number = $number;
        $task->name = "Task $number";
        $task->save();
        $task->updateQuietly(['assigned_at' => now()->subHours(12 - $number)]);
    }

    $this->get(route('dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('recentlyAssignedTasks', 10)
            ->where('recentlyAssignedTasks.0.name', 'Task 11')
            ->where('recentlyAssignedTasks.9.name', 'Task 2'));
});

it('sorts my open assignments by date within each priority and puts missing dates last', function () {
    $high = TaskPriority::create(['label' => 'High', 'color' => '#ff0000', 'order' => 1]);
    $low = TaskPriority::create(['label' => 'Low', 'color' => '#009900', 'order' => 2]);
    $this->task->update(['assigned_to_user_id' => $this->admin->id, 'priority_id' => $high->id]);

    foreach (['2027-05-11', '2027-05-08', '2027-05-01'] as $index => $date) {
        $task = $this->task->replicate();
        $task->number = $index + 2;
        $task->due_on = $date;
        $task->priority_id = $index === 2 ? $low->id : $high->id;
        $task->save();
    }

    foreach (['' => [4, 3, 2, 1], 'asc' => [3, 2, 1, 4], 'desc' => [4, 3, 2, 1]] as $sort => $order) {
        $this->get(route('my-work.tasks.index', $sort ? ['sort' => ['priority' => $sort]] : []))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('projects.0.tasks', fn ($tasks) => $tasks->pluck('number')->all() === $order));
    }
});

it('refreshes both sides of a reassignment and only the current assignee for comments', function () {
    $member = User::factory()->create();
    $this->project->users()->attach($member);
    $this->task->update(['assigned_to_user_id' => $this->admin->id]);
    Event::fake([DashboardUpdated::class]);

    $this->task->update(['assigned_to_user_id' => $member->id]);
    $this->task->comments()->create(['user_id' => $this->admin->id, 'content' => 'Ready']);

    $events = Event::dispatched(DashboardUpdated::class);
    expect(collect($events[0][0]->broadcastOn())->pluck('name')->all())->toEqualCanonicalizing([
        "private-App.Models.User.{$this->admin->id}", "private-App.Models.User.{$member->id}",
    ])->and(collect($events[1][0]->broadcastOn())->pluck('name')->all())->toBe([
        "private-App.Models.User.{$member->id}",
    ]);
});

it('removes newly hidden tasks for clients without broadcasting subsequent private progress', function () {
    $client = User::factory()->create()->assignRole('client');
    $client->clientCompanies()->attach($this->project->client_company_id);
    User::factory()->create();
    Event::fake([DashboardUpdated::class]);

    $this->task->update(['hidden_from_clients' => true]);
    $this->task->update(['completed_at' => now()]);

    $events = Event::dispatched(DashboardUpdated::class);
    expect(collect($events[0][0]->broadcastOn())->pluck('name')->all())->toEqualCanonicalizing([
        "private-App.Models.User.{$this->admin->id}", "private-App.Models.User.{$client->id}",
    ])->and(collect($events[1][0]->broadcastOn())->pluck('name')->all())->toBe([
        "private-App.Models.User.{$this->admin->id}",
    ]);
});

it('refreshes both added and removed project members', function () {
    [$old, $new] = User::factory()->count(2)->create();
    $this->project->users()->attach($old);
    Event::fake([DashboardUpdated::class]);

    $this->post(route('projects.user_access', $this->project), ['users' => [$new->id]])
        ->assertRedirect();

    Event::assertDispatchedOnce(DashboardUpdated::class);
    $event = Event::dispatched(DashboardUpdated::class)->first()[0];
    expect(collect($event->broadcastOn())->pluck('name')->all())->toEqualCanonicalizing([
        "private-App.Models.User.{$this->admin->id}",
        "private-App.Models.User.{$old->id}",
        "private-App.Models.User.{$new->id}",
    ]);
});

it('lists only my open steps on visible tasks even when someone else owns the parent', function () {
    $client = User::factory()->create()->assignRole('client');
    $client->clientCompanies()->attach($this->project->client_company_id);
    $this->task->update(['assigned_to_user_id' => $this->admin->id]);
    $this->task->addSubtask(['name' => 'Mine', 'assigned_to_user_id' => $client->id, 'order_column' => 1]);
    $this->task->addSubtask(['name' => 'Done', 'assigned_to_user_id' => $client->id, 'order_column' => 2, 'completed_at' => now()]);
    $this->task->addSubtask(['name' => 'Other', 'assigned_to_user_id' => $this->admin->id, 'order_column' => 3]);
    $this->actingAs($client);

    foreach (['dashboard' => 'remainingTasks', 'my-work.tasks.index' => 'projects.0.tasks'] as $route => $key) {
        $this->get(route($route))->assertInertia(fn (Assert $page) => $page
            ->has($key, 1)->has("$key.0.subtasks", 1)->where("$key.0.subtasks.0.name", 'Mine'));
    }

    $this->task->update(['hidden_from_clients' => true]);
    $this->get(route('dashboard'))->assertInertia(fn (Assert $page) => $page->has('remainingTasks', 0));
    $this->get(route('my-work.tasks.index'))->assertInertia(fn (Assert $page) => $page->has('projects.0.tasks', 0));
});
