<?php

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    resetPermissionServiceCache();
    seedAccessControl();
    createOwnerCompany();
    $this->actingAs($this->admin = createAdmin());
    ['project' => $this->project, 'task' => $this->task] = createProjectWithTask();
    $this->other = $this->task->replicate();
    $this->other->fill(['name' => 'Blocker', 'number' => 2])->save();
    $this->url = route('projects.tasks.dependencies', [$this->project, $this->task]);
    $this->payload = ['other_id' => $this->other->id, 'direction' => 'blocked_by', 'linked' => true];
});

it('links visible project work from both ends and rejects self links and longer cycles', function () {
    $otherUrl = route('projects.tasks.dependencies', [$this->project, $this->other]);
    $this->putJson($this->url, $this->payload)->assertJsonPath('blocked_by.0.name', 'Blocker');
    $this->putJson($this->url, $this->payload)->assertJsonCount(1, 'blocked_by');
    $this->getJson($otherUrl)->assertJsonPath('blocks.0.id', $this->task->id);
    $this->putJson($otherUrl, $this->payload)->assertUnprocessable();
    $next = $this->task->replicate();
    $next->fill(['number' => 3])->save();
    $this->putJson($otherUrl, ['other_id' => $next->id] + $this->payload)->assertOk();
    $this->putJson($this->url, ['direction' => 'blocks', 'other_id' => $next->id] + $this->payload)->assertUnprocessable();
    $this->putJson($otherUrl, ['direction' => 'blocks', 'linked' => false, 'other_id' => $this->task->id])->assertJsonCount(0, 'blocks');
    $this->getJson($this->url)->assertOk()->assertJsonCount(0, 'blocked_by');
});

it('limits dependency reads and writes by project, visibility and edit permission', function () {
    $foreign = createProjectWithTask()['task'];
    $options = route('projects.tasks.options', $this->project);
    $this->getJson($options.'?search=Home')->assertJsonCount(1);
    $this->getJson($options.'?search=Absent')->assertJsonCount(0);
    $this->putJson($this->url, ['other_id' => $foreign->id] + $this->payload)->assertNotFound();
    $this->putJson($this->url, $this->payload)->assertOk();
    $this->other->update(['hidden_from_clients' => true]);
    $client = User::factory()->create();
    $client->assignRole('client');
    $client->clientCompanies()->attach($this->project->clientCompany);
    resetPermissionServiceCache();
    $this->actingAs($client)->getJson($this->url)->assertOk()->assertJsonCount(0, 'blocked_by');
    $this->getJson($options.'?search=Blocker')->assertExactJson([]);
    $this->putJson($this->url, $this->payload)->assertForbidden();
});
