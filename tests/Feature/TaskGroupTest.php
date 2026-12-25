<?php

use App\Events\TaskGroup\TaskGroupCreated;
use App\Events\TaskGroup\TaskGroupDeleted;
use App\Events\TaskGroup\TaskGroupOrderChanged;
use App\Events\TaskGroup\TaskGroupRestored;
use App\Events\TaskGroup\TaskGroupUpdated;
use App\Models\TaskGroup;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;

uses(RefreshDatabase::class);

beforeEach(function () {
    resetPermissionServiceCache();
    seedAccessControl();
    createOwnerCompany();
    $this->admin = createAdmin();
    $this->actingAs($this->admin);

    ['project' => $this->project] = createProjectWithTask();
});

it('creates a task group', function () {
    Event::fake([TaskGroupCreated::class]);

    $this->post(route('projects.task-groups.store', $this->project), [
        'name' => 'Review',
        'color' => '#112233',
    ])->assertRedirect(route('projects.tasks', $this->project))
        ->assertSessionHas('flash.title', 'Tasks group created');

    $group = TaskGroup::where('name', 'Review')->first();

    expect($group)->not->toBeNull()
        ->and($group->project_id)->toBe($this->project->id)
        ->and($group->color)->toBe('#112233');

    Event::assertDispatched(TaskGroupCreated::class);
});

it('updates a task group', function () {
    Event::fake([TaskGroupUpdated::class]);

    $group = TaskGroup::create([
        'project_id' => $this->project->id,
        'name' => 'Review',
    ]);

    $this->put(route('projects.task-groups.update', [$this->project, $group]), [
        'name' => 'Ready for review',
        'color' => '#445566',
    ])->assertRedirect(route('projects.tasks', $this->project))
        ->assertSessionHas('flash.title', 'Tasks group updated');

    expect($group->fresh()->name)->toBe('Ready for review');
    Event::assertDispatched(TaskGroupUpdated::class);
});

it('archives an empty task group and restores it', function () {
    Event::fake([TaskGroupDeleted::class, TaskGroupRestored::class]);

    $group = TaskGroup::create([
        'project_id' => $this->project->id,
        'name' => 'Empty',
    ]);

    $this->from(route('projects.tasks', $this->project))
        ->delete(route('projects.task-groups.destroy', [$this->project, $group]))
        ->assertRedirect(route('projects.tasks', $this->project))
        ->assertSessionHas('flash.title', 'Tasks group archived');

    expect(TaskGroup::withArchived()->find($group->id)->archived_at)->not->toBeNull();

    $this->from(route('projects.tasks', $this->project))
        ->post(route('projects.task-groups.restore', [$this->project, $group->id]))
        ->assertRedirect(route('projects.tasks', $this->project))
        ->assertSessionHas('flash.title', 'Tasks group restored');

    expect(TaskGroup::find($group->id))->not->toBeNull();
    Event::assertDispatched(TaskGroupDeleted::class);
    Event::assertDispatched(TaskGroupRestored::class);
});

it('reorders task groups', function () {
    Event::fake([TaskGroupOrderChanged::class]);

    $second = TaskGroup::create([
        'project_id' => $this->project->id,
        'name' => 'Doing',
    ]);

    $first = $this->project->taskGroups()->where('name', 'To Do')->first();

    $this->postJson(route('projects.task-groups.reorder', $this->project), [
        'ids' => [$second->id, $first->id],
    ])->assertOk();

    expect($second->fresh()->order_column)->toBeLessThan($first->fresh()->order_column);
    Event::assertDispatched(TaskGroupOrderChanged::class);
});

it('rejects group IDs from another project before changing the order', function () {
    Event::fake([TaskGroupOrderChanged::class]);
    ['group' => $foreignGroup] = createProjectWithTask();
    $group = $this->project->taskGroups()->firstOrFail();
    $order = $group->order_column;

    $this->postJson(route('projects.task-groups.reorder', $this->project), [
        'ids' => [$foreignGroup->id, $group->id],
    ])->assertUnprocessable();

    expect($group->fresh()->order_column)->toBe($order);
    Event::assertNotDispatched(TaskGroupOrderChanged::class);
});

it('does not edit or archive a group through another project', function () {
    $manager = User::factory()->create()->assignRole('manager');
    $this->project->users()->attach($manager);
    ['project' => $other] = createProjectWithTask();
    $group = $other->taskGroups()->create(['name' => 'Private']);
    $params = [$this->project, $group];

    $this->actingAs($manager);
    $this->putJson(route('projects.task-groups.update', $params), ['name' => 'Changed'])->assertNotFound();
    $this->deleteJson(route('projects.task-groups.destroy', $params))->assertNotFound();
    expect(TaskGroup::findOrFail($group->id)->name)->toBe('Private');
});

it('does not restore a group through another project', function () {
    Event::fake([TaskGroupRestored::class]);
    ['group' => $foreignGroup] = createProjectWithTask();
    $foreignGroup->archive();

    $this->postJson(route('projects.task-groups.restore', [$this->project, $foreignGroup->id]))
        ->assertNotFound();

    expect(TaskGroup::withArchived()->findOrFail($foreignGroup->id)->archived_at)->not->toBeNull();
    Event::assertNotDispatched(TaskGroupRestored::class);
});

it('keeps a nonempty group and its tasks on the board', function () {
    Event::fake([TaskGroupDeleted::class]);
    $group = $this->project->taskGroups()->sole();
    $this->delete(route('projects.task-groups.destroy', [$this->project, $group]))
        ->assertRedirect(route('projects.tasks', $this->project))
        ->assertSessionHas('flash.type', 'warning');

    expect(TaskGroup::findOrFail($group->id)->tasks()->sole()->name)->toBe('Homepage');
    Event::assertNotDispatched(TaskGroupDeleted::class);
});

it('rejects repeated or archived groups in a reorder', function () {
    Event::fake([TaskGroupOrderChanged::class]);
    $group = $this->project->taskGroups()->sole();
    $archived = $this->project->taskGroups()->create(['name' => 'Old']);
    $archived->archive();

    foreach ([$group->id, $archived->id] as $id) {
        $this->postJson(route('projects.task-groups.reorder', $this->project), [
            'ids' => [$group->id, $id],
        ])->assertJsonValidationErrors('ids.1');
    }

    Event::assertNotDispatched(TaskGroupOrderChanged::class);
});

it('broadcasts group changes only to the owning project', function () {
    $group = $this->project->taskGroups()->sole();
    $events = [
        new TaskGroupCreated($group),
        new TaskGroupUpdated($group),
        new TaskGroupDeleted($group->id, $this->project->id),
        new TaskGroupOrderChanged($this->project->id, [$group->id]),
    ];

    foreach ($events as $event) {
        expect(array_column($event->broadcastOn(), 'name'))->toBe(["private-App.Models.Project.{$this->project->id}"]);
    }
});

it('does not let a project manager edit a group after it is archived', function () {
    $manager = User::factory()->create()->assignRole('manager');
    $this->project->users()->attach($manager);
    $group = $this->project->taskGroups()->create(['name' => 'Retired']);
    $group->archive();
    $this->actingAs($manager)
        ->putJson(route('projects.task-groups.update', [$this->project, $group]), ['name' => 'Renamed'])
        ->assertNotFound();
    expect($group->fresh()->name)->toBe('Retired');
});
