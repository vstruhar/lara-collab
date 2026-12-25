<?php

use App\Events\Task\TaskCreated;
use App\Events\Task\TaskDeleted;
use App\Events\Task\TaskGroupChanged;
use App\Events\Task\TaskOrderChanged;
use App\Events\Task\TaskRestored;
use App\Events\Task\TaskUpdated;
use App\Models\Label;
use App\Models\Task;
use App\Models\TaskGroup;
use App\Models\TaskPriority;
use App\Models\User;
use App\Services\RichTextSanitizer;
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

it('loads card relations once across columns and skips them on a timer refresh', function () {
    $other = $this->project->taskGroups()->create(['name' => 'Review']);
    $this->task->replicate()->fill(['group_id' => $other->id, 'number' => 2])->save();
    $this->task->timeLogs()->create(['user_id' => $this->admin->id, 'minutes' => 25]);

    DB::enableQueryLog();
    $response = $this->get(route('projects.tasks.open', [$this->project, $this->task]))->assertOk();
    $reads = fn (string $table) => collect(DB::getQueryLog())->pluck('query')
        ->filter(fn ($sql) => str_contains(str_replace(['"', '`'], '', $sql), "from $table "));

    expect($reads('attachments'))->toHaveCount(1)
        ->and($reads('task_groups'))->toHaveCount(1);
    DB::flushQueryLog();
    $response->assertInertia(fn (Assert $page) => $page
        ->where('openedTask.time_logs.0.minutes', 25)
        ->has("groupedTasks.{$other->id}", 1)
        ->reloadOnly('activeTimers'));
    DB::disableQueryLog();

    expect($reads('task_groups'))->toBeEmpty()->and($reads('attachments'))->toBeEmpty();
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

it('prevents a developer from moving or reordering tasks in another project', function () {
    config(['app.debug' => false]);
    Event::fake([TaskOrderChanged::class, TaskGroupChanged::class]);
    $developer = User::factory()->create()->assignRole('developer');
    $this->project->users()->attach($developer);
    $destination = $this->project->taskGroups()->create(['name' => 'Review']);
    ['project' => $other, 'task' => $foreign] = createProjectWithTask();
    $second = $foreign->replicate();
    $second->number = 2;
    $second->save();
    $columns = ['id', 'group_id', 'order_column', 'ordered_at'];
    $before = $other->tasks()->get($columns)->toArray();

    $this->actingAs($developer)->getJson(route('projects.tasks', $other))->assertForbidden();
    $move = route('projects.tasks.move', $this->project);
    $this->postJson($move, [
        'from_group_id' => $this->group->id, 'to_group_id' => $this->group->id,
        'ids' => [$foreign->id, $second->id], 'from_index' => 0, 'to_index' => 0,
    ])->assertNotFound();
    $this->postJson($move, [
        'from_group_id' => $this->group->id, 'to_group_id' => $destination->id,
        'ids' => [$foreign->id], 'task_id' => $foreign->id,
    ])->assertNotFound()->assertJsonMissingPath('trace');
    $this->postJson(route('projects.tasks.reorder', $this->project), [
        'group_id' => $this->group->id, 'ids' => [$foreign->id, $this->task->id], 'task_id' => $foreign->id,
    ])->assertOk()->assertJsonPath('stale', true);

    expect($other->tasks()->get($columns)->toArray())->toBe($before);
    Event::assertNotDispatched(TaskGroupChanged::class);
    Event::assertDispatched(TaskOrderChanged::class, fn ($event) => $event->taskIds === [$this->task->id] && $event->taskId === 0);
});

it('rejects task reorders for invalid, foreign or archived groups before broadcasting', function () {
    Event::fake([TaskOrderChanged::class]);
    ['group' => $foreign] = createProjectWithTask();
    $this->group->archive();

    $active = $this->project->taskGroups()->create(['name' => 'Review']);
    foreach ([$active->id.'invalid', $foreign->id, $this->group->id] as $groupId) {
        $this->postJson(route('projects.tasks.reorder', $this->project), [
            'group_id' => $groupId, 'ids' => [$this->task->id],
        ])->assertNotFound();
    }

    expect($this->task->fresh()->ordered_at)->toBeNull();
    Event::assertNotDispatched(TaskOrderChanged::class);
});

it('keeps an older task moved to the top above newer tasks after reload', function (string $source) {
    Event::fake([TaskGroupChanged::class]);
    $destination = $this->project->taskGroups()->create(['name' => 'Review']);
    $this->travel(1)->hour();
    $newer = $this->task->replicate();
    $newer->group_id = $destination->id;
    $newer->number = 2;
    $newer->save();

    if ($source === 'drawer') {
        $this->putJson(route('projects.tasks.update', [$this->project, $this->task]), [
            'group_id' => (string) $destination->id,
        ])->assertOk();
    } else {
        $this->postJson(route('projects.tasks.move', $this->project), [
            'ids' => [$this->task->id, $newer->id],
            'from_group_id' => $this->group->id,
            'to_group_id' => $destination->id,
            'task_id' => $this->task->id,
        ])->assertOk();
    }

    $this->get(route('projects.tasks', $this->project))
        ->assertInertia(fn (Assert $page) => $page
            ->where("groupedTasks.{$destination->id}.0.id", $this->task->id)
            ->where("groupedTasks.{$destination->id}.1.id", $newer->id));
})->with(['drawer', 'drag']);

it('archives and restores a task', function () {
    Event::fake([TaskDeleted::class, TaskRestored::class]);

    $this->from(route('projects.tasks', $this->project))
        ->delete(route('projects.tasks.destroy', [$this->project, $this->task]))
        ->assertRedirect(route('projects.tasks', $this->project))
        ->assertSessionHas('flash.title', 'Task archived');

    expect(Task::withArchived()->find($this->task->id)->archived_at)->not->toBeNull();

    ['project' => $other] = createProjectWithTask();
    $this->postJson(route('projects.tasks.restore', [$other, $this->task]))->assertNotFound();
    expect($this->task->refresh()->archived_at)->not->toBeNull();
    Event::assertNotDispatched(TaskRestored::class);

    $this->from(route('projects.tasks', $this->project))
        ->post(route('projects.tasks.restore', [$this->project, $this->task]))
        ->assertRedirect(route('projects.tasks', $this->project))
        ->assertSessionHas('flash.title', 'Task restored');

    expect(Task::find($this->task->id))->not->toBeNull();
    Event::assertDispatched(TaskDeleted::class);
    Event::assertDispatched(TaskRestored::class);
});

it('requires the task to belong to the project on task and nested routes', function (string $role) {
    ['task' => $otherTask] = createProjectWithTask();
    $member = User::factory()->create()->assignRole($role);
    $this->project->users()->attach($member);
    $this->actingAs($member);

    $target = [$this->project, $otherTask];

    $this->get(route('projects.tasks.open', $target))->assertNotFound();
    $this->putJson(route('projects.tasks.update', $target), ['name' => 'Changed'])->assertNotFound();
    $this->getJson(route('projects.tasks.comments', $target))->assertNotFound();
    $this->postJson(route('projects.tasks.comments.store', $target), ['content' => 'New comment'])->assertNotFound();
    $this->postJson(route('projects.tasks.complete', $target), ['completed' => true])->assertNotFound();
    $this->postJson(route('projects.tasks.subtasks.store', $target), ['name' => 'Draft'])->assertNotFound();
    $this->postJson(route('projects.tasks.time-logs.store', $target), ['minutes' => 45])->assertNotFound();
    $this->postJson(route('projects.tasks.time-logs.timer.start', $target))->assertNotFound();
    $this->deleteJson(route('projects.tasks.destroy', $target))->assertNotFound();

    expect($otherTask->refresh()->name)->toBe('Homepage')
        ->and($otherTask->completed_at)->toBeNull()
        ->and($otherTask->archived_at)->toBeNull()
        ->and($otherTask->subtasks)->toBeEmpty()
        ->and($otherTask->timeLogs)->toBeEmpty();
})->with(['developer', 'manager']);

it('distinguishes overdue, due today, undated and completed tasks on the board', function () {
    $this->freezeTime();
    $this->task->update(['due_on' => today()->subDay()]);
    foreach ([today(), null, today()->subDay()] as $index => $date) {
        $copy = $this->task->replicate();
        $copy->fill(['number' => $index + 2, 'due_on' => $date, 'completed_at' => $index === 2 ? now() : null])->save();
    }

    foreach (['overdue' => [true, 1], 'not_set' => [true, 3], 'status' => ['completed', 4]] as $filter => [$value, $number]) {
        $tasks = $this->get(route('projects.tasks', [$this->project, $filter => $value]))
            ->assertOk()->inertiaProps("groupedTasks.{$this->group->id}");
        expect(array_column($tasks, 'number'))->toBe([$number]);
    }
});

it('combines group, assignee, label and search filters when loading more tasks', function () {
    $label = Label::create(['name' => 'Bug', 'color' => 'red']);
    $this->task->update(['assigned_to_user_id' => $this->admin->id]);
    $this->task->labels()->attach($label);
    $withoutLabel = $this->task->replicate();
    $withoutLabel->number = 2;
    $withoutLabel->save();
    $filters = [
        'groups' => [$this->group->id], 'assignees' => [$this->admin->id],
        'labels' => [$label->id], 'search' => 'Home',
    ];
    $url = fn ($filters) => route('projects.tasks.more', [$this->project, $this->group, ...$filters]);
    $this->postJson($url($filters), ['loaded' => []])->assertOk()
        ->assertJsonCount(1, 'tasks')->assertJsonPath('tasks.0.id', $this->task->id);

    foreach (['groups' => [99999], 'assignees' => [99999], 'search' => 'Missing'] as $field => $value) {
        $this->postJson($url([$field => $value] + $filters), ['loaded' => []])->assertOk()->assertJsonCount(0, 'tasks');
    }
});

it('sorts both priority directions with unprioritized tasks last', function () {
    foreach ([1, 2] as $order) {
        $priority = TaskPriority::create(['label' => "Level $order", 'order' => $order, 'color' => '#ff0000']);
        $copy = $this->task->replicate();
        $copy->fill(['priority_id' => $priority->id, 'number' => $order + 1])->save();
    }

    foreach (['asc' => [2, 3, 1], 'desc' => [3, 2, 1]] as $direction => $expected) {
        $items = $this->get(route('projects.tasks', [$this->project, 'sort' => ['priority' => $direction]]))
            ->assertOk()->inertiaProps("groupedTasks.{$this->group->id}");
        expect(array_column($items, 'number'))->toBe($expected);
    }
});

it('lists archived tasks separately and omits them after restoration', function () {
    $this->task->archive();
    $url = route('projects.tasks', [$this->project, 'archived' => 1]);
    $key = "groupedTasks.{$this->group->id}";
    $this->get($url)->assertInertia(fn (Assert $page) => $page
        ->where("$key.0.id", $this->task->id)->has('remainingTasks', 0));
    $this->post(route('projects.tasks.restore', [$this->project, $this->task]))->assertRedirect();
    $this->get($url)->assertInertia(fn (Assert $page) => $page->has($key, 0));
});

it('clears fixed charges when switching a task back to hourly pricing', function () {
    $this->task->update(['pricing_type' => 'fixed', 'fixed_price' => 1299]);
    $this->putJson(route('projects.tasks.update', [$this->project, $this->task]), ['pricing_type' => 'hourly'])
        ->assertOk()->assertJsonPath('value', 'hourly');
    expect($this->task->fresh()->fixed_price)->toBeNull();
});

it('rejects oversized rich text before changing tasks, discussions or notes', function () {
    $long = str_repeat('x', RichTextSanitizer::MAX_LENGTH + 1);
    $params = [$this->project, $this->task];
    $this->putJson(route('projects.tasks.update', $params), ['description' => $long])
        ->assertJsonValidationErrors('description');
    $this->postJson(route('projects.tasks.comments.store', $params), ['content' => $long])
        ->assertJsonValidationErrors('content');
    $this->postJson(route('projects.notes.store', $this->project), ['title' => 'Long note', 'content' => $long])
        ->assertJsonValidationErrors('content');
    expect($this->task->fresh()->description)->toBeNull()
        ->and($this->task->comments()->count())->toBe(0)
        ->and($this->project->notes()->count())->toBe(0);
});

it('requires a list of integer task IDs when requesting the next page', function () {
    $url = route('projects.tasks.more', [$this->project, $this->group]);
    $this->postJson($url, [])->assertJsonValidationErrors('loaded');
    $this->postJson($url, ['loaded' => ['bad']])->assertJsonValidationErrors('loaded.0');
    $this->postJson($url, ['loaded' => ['key' => 1]])->assertJsonValidationErrors('loaded');
    $this->postJson($url, ['loaded' => []])->assertOk()->assertJsonPath('tasks.0.id', $this->task->id);
});

it('keeps existing positions when the board sends an empty reorder', function () {
    Event::fake([TaskOrderChanged::class]);
    $before = $this->task->refresh()->order_column;
    $this->postJson(route('projects.tasks.reorder', $this->project), [
        'group_id' => $this->group->id, 'ids' => [],
    ])->assertOk();
    expect($this->task->refresh()->order_column)->toBe($before)
        ->and($this->task->ordered_at)->toBeNull();
});

it('rejects oversized task names and records a rename between two full-length names', function () {
    $name = str_repeat('a', 255);
    $payload = [
        'group_id' => $this->group->id, 'name' => $name.'x', 'pricing_type' => 'hourly',
        'hidden_from_clients' => false, 'billable' => true,
    ];
    $this->postJson(route('projects.tasks.store', $this->project), $payload)->assertJsonValidationErrors('name');
    $payload['name'] = $name;
    $this->post(route('projects.tasks.store', $this->project), $payload)->assertRedirect(route('projects.tasks', $this->project));
    $task = Task::whereName($name)->sole();
    $url = route('projects.tasks.update', [$this->project, $task]);
    $this->putJson($url, ['name' => $name.'x'])->assertJsonValidationErrors('name');
    $newName = str_repeat('b', 255);
    $this->putJson($url, ['name' => $newName])->assertOk();
    expect($task->fresh()->name)->toBe($newName)
        ->and($task->activities()->where('title', 'Task name was changed')->sole()->subtitle)
        ->toContain($name, $newName);
});

it('keeps archived tasks visible but waits for their group to be restored', function () {
    $this->task->archive();
    $this->delete(route('projects.task-groups.destroy', [$this->project, $this->group]))->assertRedirect();
    $url = route('projects.tasks', [$this->project, 'archived' => 1]);
    $this->get($url)->assertInertia(fn (Assert $page) => $page
        ->where("groupedTasks.{$this->group->id}.0.id", $this->task->id));
    $restore = route('projects.tasks.restore', [$this->project, $this->task]);
    $this->from($url)->post($restore)->assertRedirect($url)->assertSessionHas('flash.type', 'warning');
    expect($this->task->fresh()->isArchived())->toBeTrue();

    $this->post(route('projects.task-groups.restore', [$this->project, $this->group]))->assertRedirect();
    $this->post($restore)->assertRedirect();
    expect($this->task->fresh()->isArchived())->toBeFalse();
});

it('ignores cards that left the destination before a drag was saved', function () {
    Event::fake([TaskGroupChanged::class]);
    $destination = $this->project->taskGroups()->create(['name' => 'Review']);
    $other = $this->project->taskGroups()->create(['name' => 'Done']);
    $second = $this->task->replicate();
    $second->fill(['number' => 2, 'group_id' => $destination->id])->save();
    $url = route('projects.tasks.move', $this->project);
    $this->postJson($url, [
        'from_group_id' => $destination->id, 'to_group_id' => $other->id,
        'task_id' => $second->id, 'ids' => [$second->id],
    ])->assertOk();
    $before = $second->fresh();
    $this->travel(1)->minute();
    $this->postJson($url, [
        'from_group_id' => $this->group->id, 'to_group_id' => $destination->id,
        'task_id' => $this->task->id, 'ids' => [$this->task->id, $second->id],
    ])->assertOk()->assertJsonPath('stale', true);
    $this->postJson($url, [
        'from_group_id' => $destination->id, 'to_group_id' => $this->group->id,
        'task_id' => $second->id, 'ids' => [$second->id],
    ])->assertConflict();

    expect($this->task->fresh()->group_id)->toBe($destination->id)
        ->and($second->fresh()->only('group_id', 'order_column', 'ordered_at'))
        ->toBe($before->only('group_id', 'order_column', 'ordered_at'));
    Event::assertDispatched(TaskGroupChanged::class, fn ($event) => $event->taskIds === [$this->task->id]);
});

it('assigns, labels, moves, completes and archives a task selection without replacing existing labels', function () {
    $next = $this->project->taskGroups()->create(['name' => 'Review']);
    $other = $this->task->replicate();
    $other->fill(['number' => 2])->save();
    $first = Label::create(['name' => 'Old', 'color' => '#123456']);
    $label = Label::create(['name' => 'Review', 'color' => '#123456']);
    $other->labels()->attach($first);
    $first->archive();
    $ids = [$this->task->id, $other->id];
    foreach (['assign' => $this->admin->id, 'move' => $next->id, 'label' => $label->id, 'complete' => null, 'archive' => null] as $action => $value) {
        $this->post(route('projects.tasks.bulk', $this->project), compact('ids', 'action', 'value'))
            ->assertSessionHasNoErrors()->assertRedirect();
    }
    foreach (Task::onlyArchived()->whereKey($ids)->get() as $task) {
        expect($task->group_id)->toBe($next->id)
            ->and($task->assigned_to_user_id)->toBe($this->admin->id)
            ->and($task->completed_at)->not->toBeNull()
            ->and($task->labels->contains($label))->toBeTrue();
    }
    $first->unArchive();
    expect(Task::onlyArchived()->count())->toBe(2)->and($other->labels()->count())->toBe(2);
});

it('rejects a whole batch on invalid, hidden or unauthorized selections', function () {
    $foreign = createProjectWithTask();
    $url = route('projects.tasks.bulk', $this->project);
    $ids = [$this->task->id, $foreign['task']->id];
    $this->postJson($url, ['ids' => $ids, 'action' => 'archive'])->assertUnprocessable();
    $this->postJson($url, ['ids' => [$this->task->id], 'action' => 'move', 'value' => $foreign['group']->id])->assertUnprocessable();
    $client = User::factory()->create()->assignRole('client');
    $this->project->clientCompany->clients()->attach($client);
    resetPermissionServiceCache();
    $this->actingAs($client)->postJson($url, ['ids' => [$this->task->id], 'action' => 'archive'])->assertForbidden();
    $client->givePermissionTo('complete task');
    $this->task->update(['hidden_from_clients' => true]);
    $this->postJson($url, ['ids' => [$this->task->id], 'action' => 'complete'])->assertUnprocessable();
    expect(Task::count())->toBe(2)->and($this->task->fresh()->completed_at)->toBeNull();
});
