<?php

use App\Events\Task\TaskCreated;
use App\Events\Task\TaskDeleted;
use App\Events\Task\TaskGroupChanged;
use App\Events\Task\TaskOrderChanged;
use App\Events\Task\TaskRestored;
use App\Events\Task\TaskUpdated;
use App\Models\Task;
use App\Models\TaskGroup;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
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
        'group' => $this->group,
        'task' => $this->task,
    ] = createProjectWithTask();
});

it('shows the task board and an open task', function () {
    $this->get(route('projects.tasks', $this->project))
        ->assertOk()
        ->assertSee('Homepage')
        ->assertInertia(fn (Assert $page) => $page
            ->component('Projects/Tasks/Index')
            ->where('openedTask', null));

    $this->get(route('projects.tasks.open', [$this->project, $this->task]))
        ->assertOk()
        ->assertSee('Homepage')
        ->assertInertia(fn (Assert $page) => $page
            ->component('Projects/Tasks/Index')
            ->where('openedTask.id', $this->task->id));
});

it('loads 10 tasks per group including completed tasks and pages each group independently', function () {
    $second = $this->project->taskGroups()->create(['name' => 'Review']);
    $this->task->update(['completed_at' => now()]);

    foreach (range(2, 39) as $number) {
        Task::create([
            'project_id' => $this->project->id,
            'group_id' => $number <= 29 ? $this->group->id : $second->id,
            'created_by_user_id' => $this->admin->id,
            'name' => "Item $number",
            'number' => $number,
            'completed_at' => $number % 2 ? now() : null,
        ]);
    }

    $id = $this->group->id;
    $board = $this->get(route('projects.tasks', $this->project))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has("groupedTasks.$id", 10)
            ->where("remainingTasks.$id", 19)
            ->has("groupedTasks.{$second->id}", 10)
            ->where("remainingTasks.{$second->id}", 0));

    $first = collect($board->inertiaProps("groupedTasks.$id"));
    expect($first->whereNotNull('completed_at'))->not->toBeEmpty()
        ->and($first->whereNull('completed_at'))->not->toBeEmpty();

    $url = route('projects.tasks.more', [$this->project, $this->group]);
    $loaded = $first->pluck('id');
    $linked = $this->group->tasks()->whereKeyNot($loaded->all())->firstOrFail();
    $this->get(route('projects.tasks.open', [$this->project, $linked]))
        ->assertInertia(fn (Assert $page) => $page
            ->where('openedTask.id', $linked->id)
            ->has("groupedTasks.$id", 9)
            ->where("remainingTasks.$id", 19));

    foreach ([10, 9] as $size) {
        $page = $this->postJson($url, ['loaded' => $loaded->all()])
            ->assertOk()
            ->assertJsonCount($size, 'tasks')
            ->assertJsonPath('remaining', 29 - $loaded->count() - $size);
        $loaded = $loaded->merge(collect($page->json('tasks'))->pluck('id'));
    }

    expect($loaded->unique())->toHaveCount(29)
        ->and($loaded->all())->toEqualCanonicalizing($this->group->tasks()->pluck('id')->all());
});

it('keeps task filters and project boundaries on subsequent pages', function () {
    $completed = $this->task->replicate();
    $completed->fill(['name' => 'Launch plan', 'number' => 2, 'completed_at' => now()])->save();
    $other = createProjectWithTask();

    $this->get(route('projects.tasks', [$this->project, 'status' => 'completed']))
        ->assertInertia(fn (Assert $page) => $page
            ->has("groupedTasks.{$this->group->id}", 1)
            ->where("groupedTasks.{$this->group->id}.0.id", $completed->id));

    $url = route('projects.tasks.more', [$this->project, $this->group]);
    $this->postJson($url.'?search=Launch&sort[priority]=asc', ['loaded' => []])
        ->assertOk()
        ->assertJsonCount(1, 'tasks')
        ->assertJsonPath('tasks.0.id', $completed->id);
    $this->postJson($url.'?status=completed', ['loaded' => [$completed->id]])
        ->assertOk()
        ->assertJsonCount(0, 'tasks');
    $this->postJson(route('projects.tasks.more', [$this->project, $other['group']]), ['loaded' => []])
        ->assertNotFound();
});

it('creates a task', function () {
    Event::fake([TaskCreated::class]);

    $this->post(route('projects.tasks.store', $this->project), [
        'name' => 'Write copy',
        'group_id' => $this->group->id,
        'assigned_to_user_id' => null,
        'description' => 'Homepage hero',
        'due_on' => null,
        'estimation' => null,
        'priority_id' => null,
        'pricing_type' => 'hourly',
        'fixed_price' => null,
        'hidden_from_clients' => false,
        'billable' => true,
        'subscribed_users' => [],
        'labels' => [],
        'attachments' => [],
    ])->assertRedirect(route('projects.tasks', $this->project))
        ->assertSessionHas('flash.title', 'Task added');

    expect(Task::where('name', 'Write copy')->first())->not->toBeNull();
    Event::assertDispatched(TaskCreated::class);
});

it('shows fixed prices in the same client currency as invoices and reports', function () {
    $eur = DB::table('currencies')->insertGetId(['code' => 'EUR', 'name' => 'Euro', 'symbol' => '€', 'decimals' => 2]);
    $this->project->clientCompany->update(['currency_id' => $eur]);
    $this->get(route('projects.tasks', $this->project))
        ->assertInertia(fn (Assert $page) => $page->where('currency.symbol', '€'));
});

it('preserves cents when creating a fixed price task', function () {
    Event::fake([TaskCreated::class]);
    $this->post(route('projects.tasks.store', $this->project), [
        'name' => 'Copy',
        'group_id' => $this->group->id,
        'pricing_type' => 'fixed',
        'fixed_price' => '19.99',
        'hidden_from_clients' => false,
        'billable' => true,
        'description' => null,
        'assigned_to_user_id' => null,
        'due_on' => null,
        'estimation' => null,
    ])->assertRedirect(route('projects.tasks', $this->project));
    expect(Task::where('name', 'Copy')->firstOrFail()->fixed_price)->toBe(1999);
});

it('includes the project rate when calculating the price of an hourly task on the board', function () {
    $this->project->update(['rate' => 1001]);
    $this->task->timeLogs()->create(['user_id' => $this->admin->id, 'minutes' => 30]);

    $this->get(route('projects.tasks', $this->project))
        ->assertInertia(fn (Assert $page) => $page->where("groupedTasks.{$this->group->id}.0.price", 501));
});

it('strips unsafe html from a task description', function () {
    $this->putJson(route('projects.tasks.update', [$this->project, $this->task]), [
        'description' => '<p>Safe copy</p><img src=x onerror="alert(1)">',
    ])->assertOk();

    $description = $this->task->fresh()->getRawOriginal('description');

    expect($description)->toContain('Safe copy')
        ->and($description)->not->toContain('onerror')
        ->and($description)->not->toContain('<img');
});

it('preserves emoji in a formatted task description when reopened', function () {
    $description = '<p><strong>Ready 🚀</strong> 👩🏽‍💻</p>';

    $this->putJson(route('projects.tasks.update', [$this->project, $this->task]), [
        'description' => $description,
    ])->assertOk()->assertJsonPath('value', $description);

    $this->get(route('projects.tasks.open', [$this->project, $this->task]))
        ->assertInertia(fn (Assert $page) => $page->where('openedTask.description', $description));
});

it('updates a task', function () {
    Event::fake([TaskUpdated::class]);

    $this->putJson(route('projects.tasks.update', [$this->project, $this->task]), [
        'name' => 'Homepage refresh',
    ])->assertOk();

    expect($this->task->fresh()->name)->toBe('Homepage refresh');
    Event::assertDispatched(TaskUpdated::class);
});

it('returns and broadcasts the displayed assignee when assigning and clearing a task', function () {
    Event::fake([TaskUpdated::class]);

    foreach ([$this->admin, null] as $user) {
        $response = $this->putJson(route('projects.tasks.update', [$this->project, $this->task]), [
            'assigned_to_user_id' => $user?->id,
        ])->assertOk()->assertJsonPath('value', $user?->id);

        $response->assertJsonPath($user ? 'relatedData.assigned_to_user.name' : 'relatedData.assigned_to_user', $user?->name);
        Event::assertDispatched(TaskUpdated::class, fn ($event) => $event->property === 'assigned_to_user_id'
            && $event->value === $user?->id
            && $event->relatedData === $response->json('relatedData'));
    }
});

it('completes and reopens a task', function () {
    Event::fake([TaskUpdated::class]);

    $this->postJson(route('projects.tasks.complete', [$this->project, $this->task]), [
        'completed' => true,
    ])->assertOk();

    expect($this->task->fresh()->completed_at)->not->toBeNull();

    $this->postJson(route('projects.tasks.complete', [$this->project, $this->task]), [
        'completed' => false,
    ])->assertOk();

    expect($this->task->fresh()->completed_at)->toBeNull();
    Event::assertDispatched(TaskUpdated::class);
});

it('reorders and moves a task', function () {
    Event::fake([TaskOrderChanged::class, TaskGroupChanged::class]);

    $second = Task::create([
        'project_id' => $this->project->id,
        'group_id' => $this->group->id,
        'created_by_user_id' => $this->admin->id,
        'name' => 'Footer',
        'number' => 2,
    ]);

    $this->postJson(route('projects.tasks.reorder', $this->project), [
        'ids' => [$second->id, $this->task->id],
        'group_id' => $this->group->id,
        'task_id' => $second->id,
    ])->assertOk();

    Event::assertDispatched(TaskOrderChanged::class);

    $destination = TaskGroup::create([
        'project_id' => $this->project->id,
        'name' => 'Doing',
    ]);

    $this->postJson(route('projects.tasks.move', $this->project), [
        'ids' => [$this->task->id],
        'from_group_id' => $this->group->id,
        'to_group_id' => $destination->id,
        'task_id' => $this->task->id,
    ])->assertOk();

    expect($this->task->fresh()->group_id)->toBe($destination->id);
    Event::assertDispatched(TaskGroupChanged::class);
});

it('keeps an older task dropped first above newer tasks after reload', function () {
    Event::fake([TaskGroupChanged::class]);
    $destination = $this->project->taskGroups()->create(['name' => 'Review']);
    $this->travel(1)->hour();
    $newer = $this->task->replicate();
    $newer->group_id = $destination->id;
    $newer->number = 2;
    $newer->save();

    $this->postJson(route('projects.tasks.move', $this->project), [
        'ids' => [$this->task->id, $newer->id],
        'from_group_id' => $this->group->id,
        'to_group_id' => $destination->id,
        'task_id' => $this->task->id,
    ])->assertOk();

    $this->get(route('projects.tasks', $this->project))
        ->assertInertia(fn (Assert $page) => $page
            ->where("groupedTasks.{$destination->id}.0.id", $this->task->id)
            ->where("groupedTasks.{$destination->id}.1.id", $newer->id));
});

it('archives and restores a task', function () {
    Event::fake([TaskDeleted::class, TaskRestored::class]);

    $this->from(route('projects.tasks', $this->project))
        ->delete(route('projects.tasks.destroy', [$this->project, $this->task]))
        ->assertRedirect(route('projects.tasks', $this->project))
        ->assertSessionHas('flash.title', 'Task archived');

    expect(Task::withArchived()->find($this->task->id)->archived_at)->not->toBeNull();

    $this->from(route('projects.tasks', $this->project))
        ->post(route('projects.tasks.restore', [$this->project, $this->task]))
        ->assertRedirect(route('projects.tasks', $this->project))
        ->assertSessionHas('flash.title', 'Task restored');

    expect(Task::find($this->task->id))->not->toBeNull();
    Event::assertDispatched(TaskDeleted::class);
    Event::assertDispatched(TaskRestored::class);
});

it('requires the task to belong to the project on task and comment routes', function () {
    ['task' => $otherTask] = createProjectWithTask();
    $developer = User::factory()->create();
    $developer->assignRole('developer');
    $this->project->users()->attach($developer);
    $this->actingAs($developer);

    $target = [$this->project, $otherTask];

    $this->get(route('projects.tasks.open', $target))->assertNotFound();
    $this->putJson(route('projects.tasks.update', $target), ['name' => 'Changed'])->assertNotFound();
    $this->getJson(route('projects.tasks.comments', $target))->assertNotFound();
    $this->postJson(route('projects.tasks.comments.store', $target))->assertNotFound();
});
