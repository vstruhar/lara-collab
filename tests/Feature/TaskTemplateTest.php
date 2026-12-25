<?php

use App\Models\Label;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    resetPermissionServiceCache();
    seedAccessControl();
    createOwnerCompany();
    $this->actingAs($this->admin = createAdmin());
    ['project' => $this->project, 'task' => $this->task] = createProjectWithTask();
    $this->url = route('projects.tasks.template', [$this->project, $this->task]);
});

it('uses a task as an editable template without copying completion or billing history', function () {
    $this->task->update(['description' => 'Draft', 'estimation' => 2, 'completed_at' => now(), 'hidden_from_clients' => true, 'pricing_type' => 'fixed', 'fixed_price' => 1300]);
    $this->task->addSubtask(['name' => 'Check', 'completed_at' => now(), 'order_column' => 1]);
    $this->task->labels()->attach($label = Label::create(['name' => 'Review', 'color' => '#334455']));
    $this->task->timeLogs()->create(['user_id' => $this->admin->id, 'minutes' => 30]);

    $draft = $this->getJson($this->url)->assertOk()->assertJsonMissingPath('completed_at')
        ->assertJsonMissingPath('time_logs')->assertJsonMissingPath('subtasks.0.completed_at')
        ->assertJsonPath('fixed_price', 13)->assertJsonPath('labels.0', $label->id)->json();
    $draft['name'] = 'Second page';
    $this->post(route('projects.tasks.store', $this->project), $draft)->assertSessionHasNoErrors();
    $copy = $this->project->tasks()->whereName('Second page')->firstOrFail();
    expect($copy->fixed_price)->toBe(1300)->and($copy->estimation)->toBe(2.0)
        ->and($copy->hidden_from_clients)->toBeTrue()->and($copy->subtasks[0]->completed_at)->toBeNull()
        ->and($copy->timeLogs)->toBeEmpty();
});

it('searches visible template sources within a project and denies hidden copies', function () {
    $client = User::factory()->create();
    $client->assignRole('client');
    $client->clientCompanies()->attach($this->project->clientCompany);
    $other = createProjectWithTask();
    $this->getJson(route('projects.tasks.template', [$this->project, $other['task']]))->assertNotFound();
    $this->task->update(['hidden_from_clients' => true]);
    $options = route('projects.tasks.options', $this->project);
    $this->getJson($options.'?search=Home')->assertJsonCount(1);
    $this->getJson($options.'?search=Absent')->assertJsonCount(0);
    $this->actingAs($client)->getJson($options)->assertExactJson([]);
    $this->getJson($this->url)->assertNotFound();
});
