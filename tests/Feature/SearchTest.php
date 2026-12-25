<?php

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

it('finds task names, numbers and comment text only within visible projects and discussions', function () {
    resetPermissionServiceCache();
    seedAccessControl();
    $admin = createAdmin();
    $this->actingAs($admin);
    ['project' => $project, 'task' => $task] = createProjectWithTask();
    createProjectWithTask();
    $client = User::factory()->create()->assignRole('client');
    $client->clientCompanies()->attach($project->client_company_id);
    $task->comments()->create(['user_id' => $admin->id, 'content' => '<p>Home<strong>page</strong> review</p>']);
    $task->comments()->create(['user_id' => $admin->id, 'content' => 'Homepage estimate', 'internal' => true]);
    $url = route('search', ['q' => 'HomePage']);
    $this->getJson($url)->assertOk()->assertJsonCount(2, 'tasks')->assertJsonCount(2, 'comments');
    $this->actingAs($client)->getJson($url)->assertOk()
        ->assertJsonCount(1, 'tasks')->assertJsonPath('tasks.0.id', $task->id)
        ->assertJsonCount(1, 'comments')->assertJsonPath('comments.0.excerpt', 'Homepage review')
        ->assertJsonMissingPath('tasks.0.price')->assertJsonMissingPath('comments.0.task.price');
    $this->getJson(route('search', ['q' => '#1']))->assertJsonPath('tasks.0.id', $task->id);
    $this->getJson(route('search', ['q' => '%']))->assertJsonCount(0, 'tasks');
    $task->update(['hidden_from_clients' => true]);
    $this->getJson($url)->assertJsonCount(0, 'tasks')->assertJsonCount(0, 'comments');
    $this->actingAs(User::factory()->create())->getJson($url)->assertForbidden();
});
