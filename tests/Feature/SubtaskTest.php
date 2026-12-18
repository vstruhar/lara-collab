<?php

use App\Events\Task\TaskCreated;
use App\Events\Task\TaskUpdated;
use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Inertia\Testing\AssertableInertia as Assert;

uses(RefreshDatabase::class);

beforeEach(function () {
    resetPermissionServiceCache();
    seedAccessControl();
    createOwnerCompany();
    $this->actingAs($this->admin = createAdmin());
    ['project' => $this->project, 'task' => $this->task] = createProjectWithTask();
    $this->url = route('projects.tasks.subtasks.store', [$this->project, $this->task]);
    Event::fake([TaskUpdated::class, TaskCreated::class]);
});

it('creates the ordered checklist with the parent and rejects invalid drafts', function () {
    $url = route('projects.tasks.store', $this->project);
    $task = [
        'name' => 'Launch', 'group_id' => $this->task->group_id, 'pricing_type' => 'hourly',
        'billable' => true, 'hidden_from_clients' => false,
    ];

    $this->postJson($url, $task + ['subtasks' => [['name' => ' ']]])
        ->assertJsonValidationErrors('subtasks.0.name');
    $this->assertDatabaseMissing('tasks', ['name' => 'Launch']);

    $this->post($url, $task + ['subtasks' => [
        ['name' => 'First', 'assigned_to_user_id' => $this->admin->id, 'completed' => '1'],
        ['name' => 'Second'],
    ]])->assertSessionHasNoErrors()->assertRedirect();

    $parent = Task::whereName('Launch')->firstOrFail();
    expect($parent->subtasks->pluck('name')->all())->toBe(['First', 'Second'])
        ->and($parent->subtasks[0]->assigned_to_user_id)->toBe($this->admin->id)
        ->and($parent->subtasks[0]->completed_at)->not->toBeNull()
        ->and($parent->subtasks[1]->completed_at)->toBeNull();
    Event::assertDispatched(TaskCreated::class, fn ($event) => $event->task->subtasks->count() === 2);
});

it('edits, completes, reopens and deletes subtasks independently of the parent', function () {
    $id = $this->postJson($this->url, ['name' => 'Draft'])->assertOk()->json('0.id');
    $url = "$this->url/$id";
    $this->patchJson($url, ['name' => 'Review', 'assigned_to_user_id' => $this->admin->id])
        ->assertJsonPath('0.assigned_to_user_id', $this->admin->id);
    $this->patchJson($url, ['completed' => true])->assertOk();
    expect($this->task->fresh()->completed_at)->toBeNull()
        ->and(Task::availableForInvoice()->exists())->toBeFalse();
    Event::assertDispatched(TaskUpdated::class, fn ($event) => $event->property === 'subtasks'
        && $event->value[0]['name'] === 'Review' && $event->value[0]['completed_at'] !== null);

    $this->task->update(['completed_at' => now()]);
    $this->patchJson($url, ['completed' => false])->assertJsonPath('0.completed_at', null);
    $this->patchJson($url, ['assigned_to_user_id' => null])->assertJsonPath('0.assigned_to_user_id', null);
    $this->deleteJson($url)->assertExactJson([]);
    expect($this->task->fresh()->completed_at)->not->toBeNull();
});

it('persists only a complete permutation scoped to the task', function () {
    $a = $this->postJson($this->url, ['name' => 'A'])->json('0.id');
    $b = $this->postJson($this->url, ['name' => 'B'])->json('1.id');
    $other = createProjectWithTask()['task']->subtasks()->create(['name' => 'C', 'order_column' => 1]);
    $this->patchJson("$this->url/$other->id", ['completed' => true])->assertNotFound();
    $this->deleteJson("$this->url/$other->id")->assertNotFound();
    foreach ([[$a, $a], [$b], [$b, $other->id]] as $ids) {
        $this->postJson("$this->url/reorder", compact('ids'))->assertUnprocessable();
    }
    expect($this->task->subtasks()->pluck('id')->all())->toBe([$a, $b]);
    $this->postJson("$this->url/reorder", ['ids' => [$b, $a]])->assertJsonPath('0.id', $b);
    $this->get(route('projects.tasks.open', [$this->project, $this->task]))
        ->assertInertia(fn (Assert $page) => $page->where('openedTask.subtasks.0.id', $b)
            ->where("groupedTasks.{$this->task->group_id}.0.subtasks.1.id", $a));
});

it('enforces project access, visibility and separate edit, completion and reorder permissions', function () {
    $client = User::factory()->create()->assignRole('client');
    $qa = User::factory()->create()->givePermissionTo('view tasks', 'edit task');
    $this->project->users()->attach([$client->id, $qa->id]);
    $outsider = User::factory()->create()->assignRole('developer');
    $this->task->update(['hidden_from_clients' => true]);
    $id = $this->postJson($this->url, ['name' => 'Private'])->json('0.id');
    Event::assertDispatched(TaskUpdated::class, fn ($event) => str_ends_with($event->broadcastOn()[0]->name, '.internal'));
    $url = "$this->url/$id";
    foreach ([$client, $outsider] as $invalid) {
        $this->patchJson($url, ['assigned_to_user_id' => $invalid->id])->assertUnprocessable();
    }
    $this->actingAs($outsider)->deleteJson($url)->assertForbidden();
    $this->actingAs($client)->patchJson($url, ['name' => 'Hidden'])->assertNotFound();
    $this->task->update(['hidden_from_clients' => false]);
    $this->postJson($this->url, ['name' => 'New'])->assertForbidden();
    $this->actingAs($qa)->patchJson($url, ['name' => 'Review'])->assertOk();
    $this->patchJson($url, ['completed' => true])->assertForbidden();
    $this->postJson("$this->url/reorder", ['ids' => [$id]])->assertForbidden();
});
