<?php

use App\Models\Task;
use App\Models\TaskRecurrence;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    resetPermissionServiceCache();
    seedAccessControl();
    createOwnerCompany();
    $this->travelTo('2027-01-24 09:00:00');
    $this->actingAs($this->admin = createAdmin());
    ['project' => $this->project, 'task' => $this->task] = createProjectWithTask();
    $this->url = route('projects.tasks.recurrence', [$this->project, $this->task]);
    $this->payload = ['recurrence' => ['frequency' => 'monthly', 'next_on' => '2027-01-31']];
});

it('creates a fresh task exactly once and preserves the day across shorter months', function () {
    $this->task->update(['completed_at' => now(), 'hidden_from_clients' => true]);
    $this->task->addSubtask(['name' => 'Review', 'order_column' => 1, 'completed_at' => now()]);
    $this->putJson($this->url, $this->payload)->assertExactJson($this->payload);
    $this->artisan('tasks:repeat')->assertSuccessful();
    $this->assertDatabaseCount('tasks', 1);
    auth()->forgetGuards();
    $this->travelTo('2027-01-31 00:05:00');
    $this->artisan('tasks:repeat')->assertSuccessful();
    $this->artisan('tasks:repeat')->assertSuccessful();
    $this->assertDatabaseCount('tasks', 2);
    $copy = Task::whereNumber(2)->firstOrFail();
    expect($copy->hidden_from_clients)->toBeTrue()
        ->and($copy->completed_at)->toBeNull()
        ->and($copy->subtasks->first()->completed_at)->toBeNull()
        ->and($copy->due_on->toDateString())->toBe('2027-01-31')
        ->and($copy->recurrence)->toBeNull()
        ->and($this->task->fresh()->recurrence->next_on)->toBe('2027-02-28');
    $this->travelTo('2027-02-28 00:05:00');
    $this->artisan('tasks:repeat')->assertSuccessful();
    expect($this->task->fresh()->recurrence->next_on)->toBe('2027-03-31');
    $this->actingAs($this->admin)->putJson($this->url, ['recurrence' => null])->assertOk();
    $this->assertDatabaseCount('task_recurrences', 0);
});

it('accepts a weekly schedule during creation and rejects missing and invalid dates', function () {
    foreach ([[], ['frequency' => 'weekly'], ['frequency' => 'daily', 'next_on' => '2027-02-06'], ['frequency' => 'weekly', 'next_on' => '2027-01-20']] as $invalid) {
        $this->putJson($this->url, ['recurrence' => $invalid])->assertUnprocessable();
    }
    $this->post(route('projects.tasks.store', $this->project), [
        'group_id' => $this->task->group_id, 'name' => 'Weekly review', 'pricing_type' => 'hourly',
        'hidden_from_clients' => false, 'billable' => false,
        'recurrence' => ['frequency' => 'weekly', 'next_on' => '2027-01-27'],
    ])->assertSessionHasNoErrors();
    $this->travelTo('2027-01-27 09:00:00');
    $this->artisan('tasks:repeat')->assertSuccessful();
    expect(TaskRecurrence::sole()->next_on)->toBe('2027-02-03');
    $this->assertDatabaseCount('tasks', 3);
});

it('does not copy archived work or continue on behalf of a removed project member', function () {
    $member = User::factory()->create();
    $member->assignRole('developer');
    $this->project->users()->attach($member);
    $this->actingAs($member)->putJson($this->url, $this->payload)->assertOk();
    $this->project->users()->detach($member);
    resetPermissionServiceCache();
    $this->travelTo('2027-01-31 09:00:00');
    $this->artisan('tasks:repeat')->assertSuccessful();
    $this->assertDatabaseCount('tasks', 1);
    $this->project->users()->attach($member);
    resetPermissionServiceCache();
    $this->task->archive();
    $this->artisan('tasks:repeat')->assertSuccessful();
    $this->assertDatabaseCount('tasks', 1);
});

it('catches up once after downtime and leaves the following week on schedule', function () {
    $this->putJson($this->url, ['recurrence' => ['frequency' => 'weekly', 'next_on' => '2027-01-27']])->assertOk();
    $this->travelTo('2027-02-15 09:00:00');
    $this->artisan('tasks:repeat')->assertSuccessful();
    $this->artisan('tasks:repeat')->assertSuccessful();
    $this->assertDatabaseCount('tasks', 2);
    expect(TaskRecurrence::sole()->next_on)->toBe('2027-02-17');
});
