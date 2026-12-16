<?php

use App\Models\Label;
use App\Models\Task;
use App\Models\User;
use App\Notifications\CommentCreatedNotification;
use App\Services\TaskAttachmentService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

uses(RefreshDatabase::class);

beforeEach(function () {
    resetPermissionServiceCache();
    seedAccessControl();
    createOwnerCompany();
    $this->admin = createAdmin();
    $this->actingAs($this->admin);
    ['project' => $this->project, 'task' => $this->task, 'group' => $this->group] = createProjectWithTask($this->admin);
    $this->ids = ['project_id' => $this->project->id, 'task_id' => $this->task->id];
    $this->token = $this->admin->createToken('agent', ['mcp:read', 'mcp:write']);
});

function mcpRpc(string $method, array $params = [], ?string $secret = null)
{
    Auth::forgetGuards();
    Auth::shouldUse('web');

    return test()->postJson('/mcp', [
        'jsonrpc' => '2.0', 'id' => 123, 'method' => $method, 'params' => $params,
    ], ['Authorization' => 'Bearer '.($secret ?? test()->token->plainTextToken)]);
}

function mcpCall(string $name, array $args, bool $error = false, ?string $secret = null): array
{
    $response = mcpRpc('tools/call', ['name' => $name, 'arguments' => $args], $secret)
        ->assertOk()->json();
    expect($response['result']['isError'] ?? null)->toBe($error, substr(json_encode($response), 0, 650));

    return $response['result']['structuredContent'] ?? $response['result']['content'];
}

it('redirects guests opening the connections page to sign in', function () {
    Auth::forgetGuards();
    $this->get('/account/mcp')->assertRedirect(route('auth.login.form'));
    $this->getJson('/account/mcp')->assertUnauthorized()->assertJsonMissingPath('trace');
});

it('initializes over HTTP, lists eleven tools, and returns scoped task details', function () {
    mcpRpc('initialize', ['protocolVersion' => '2025-06-18', 'capabilities' => (object) [], 'clientInfo' => ['name' => 'test', 'version' => '1']])
        ->assertOk()->assertJsonPath('result.serverInfo.name', 'Project tasks');
    mcpRpc('tools/list')->assertOk()->assertJsonCount(11, 'result.tools');
    expect(mcpCall('list_projects', [])['items'][0]['id'])->toBe($this->project->id);
    expect(mcpCall('get_project', ['project_id' => $this->project->id])['groups'][0]['open'])->toBe(1);
    expect(mcpCall('search_tasks', ['number' => 1])['items'][0]['name'])->toBe('Homepage');
    $task = mcpCall('get_task', $this->ids);
    expect($task)->toHaveKeys(['version', 'labels', 'comments', 'history', 'attachments'])
        ->not->toHaveKeys(['price', 'time_logs', 'billable']);
    expect(mcpCall('get_activity', ['project_id' => $this->project->id]))->toHaveKey('items');
});

it('moves a task and submits one summary without completing it, even after retries', function () {
    Notification::fake();
    $subscriber = User::factory()->create();
    $this->project->users()->attach($subscriber);
    $this->task->subscribedUsers()->attach($subscriber);
    $work = $this->project->taskGroups()->create(['name' => 'Development']);
    $review = $this->project->taskGroups()->create(['name' => 'Code review']);
    $this->project->update(['mcp_work_group_id' => $work->id, 'mcp_review_group_id' => $review->id]);
    $start = $this->ids + ['version' => mcpCall('get_task', $this->ids)['version'], 'request_id' => (string) Str::uuid()];
    $result = mcpCall('start_task', $start);
    expect($result['task']['group']['id'])->toBe($work->id);
    $submit = $this->ids + ['version' => $result['task']['version'], 'request_id' => (string) Str::uuid(), 'summary' => 'Fixed and verified the layout.'];
    expect(mcpCall('submit_for_review', $submit)['move'])->toBe('moved');
    expect(mcpCall('submit_for_review', $submit)['replayed'])->toBeTrue();
    Notification::assertSentToTimes($subscriber, CommentCreatedNotification::class, 1);
    mcpCall('submit_for_review', ['summary' => 'Changed summary'] + $submit, true);
    expect($this->task->refresh()->group_id)->toBe($review->id)
        ->and($this->task->completed_at)->toBeNull()
        ->and($this->task->comments()->count())->toBe(1)
        ->and($this->task->comments()->first()->user_id)->toBe($this->admin->id);
});

it('creates, updates, labels, assigns and comments without accepting arbitrary fields', function () {
    $label = Label::create(['name' => 'bug', 'color' => 'red']);
    $args = ['request_id' => (string) Str::uuid(), 'name' => 'Fix menu', 'project_id' => $this->project->id, 'group_id' => $this->group->id];
    $created = mcpCall('create_task', $args);
    expect(mcpCall('create_task', $args)['task_id'])->toBe($created['task_id']);
    $target = ['project_id' => $this->project->id, 'task_id' => $created['task_id']];
    $edit = $target + ['request_id' => (string) Str::uuid(), 'description' => 'Fix navigation', 'assigned_to_user_id' => $this->admin->id, 'labels' => [$label->id], 'due_on' => '2027-01-15', 'version' => $created['task']['version']];
    mcpCall('update_task', $edit + ['completed_at' => now()->toJSON()], true);
    mcpCall('update_task', ['assigned_to_user_id' => User::factory()->create()->id] + $edit, true);
    $updated = mcpCall('update_task', $edit);
    expect($updated['task']['labels'][0]['id'])->toBe($label->id)
        ->and($updated['task']['assignee']['id'])->toBe($this->admin->id)
        ->and($updated['task']['due_on'])->toBe('2027-01-15');
    mcpCall('update_task', ['request_id' => (string) Str::uuid()] + $edit, true);
    mcpCall('add_comment', $target + ['request_id' => (string) Str::uuid(), 'content' => 'Making progress.']);
    expect(mcpCall('get_task', $target)['comments']['items'][0]['content'])->toBe('Making progress.');
});

it('requires a real scoped token and isolates it from other routes and browser sessions', function () {
    $this->postJson('/mcp', ['method' => 'tools/list'])->assertUnauthorized();
    $ordinary = $this->admin->createToken('ordinary', ['*']);
    mcpRpc('tools/list', [], $ordinary->plainTextToken)->assertUnauthorized();
    $expired = $this->admin->createToken('expired', ['mcp:read'], now()->subMinute());
    mcpRpc('tools/list', [], $expired->plainTextToken)->assertUnauthorized();
    $this->withToken($this->token->plainTextToken)->getJson('/api/user')->assertUnauthorized();
    $this->getJson('/dashboard')->assertUnauthorized();
    $this->postJson('/account/mcp', ['name' => 'invalid', 'mode' => 'write'])->assertUnauthorized();

    $other = User::factory()->create();
    $other->assignRole('developer');
    $otherToken = $other->createToken('other', ['mcp:read']);
    $this->actingAs($this->admin, 'web');
    $this->withToken($otherToken->plainTextToken)->postJson('/mcp', [
        'jsonrpc' => '2.0', 'id' => 2, 'method' => 'tools/call', 'params' => ['name' => 'list_projects', 'arguments' => []],
    ])->assertOk()->assertJsonCount(0, 'result.structuredContent.items');
    $this->token->accessToken->delete();
    mcpRpc('tools/list')->assertUnauthorized();
});

it('manages personal connections without showing tokens again or deleting unrelated tokens', function () {
    $foreign = User::factory()->create()->createToken('other', ['mcp:read']);
    $ordinary = $this->admin->createToken('api');
    $secret = $this->postJson('/account/mcp', ['name' => 'Tablet', 'mode' => 'read'])
        ->assertCreated()->json('token');
    $this->get('/account/mcp')->assertOk()->assertDontSee($secret)
        ->assertInertia(fn ($page) => $page->has('connections', 2)->missing('connections.0.token'));
    $this->deleteJson('/account/mcp/'.$foreign->accessToken->id)->assertNotFound();
    $this->deleteJson('/account/mcp/'.$ordinary->accessToken->id)->assertNotFound();
    $this->deleteJson('/account/mcp/'.$this->token->accessToken->id)->assertNoContent();
    mcpRpc('tools/list')->assertUnauthorized();
    mcpRpc('tools/list', [], $secret)->assertJsonCount(6, 'result.tools');
});

it('denies all five writes with read-only credentials and blocks arbitrary fields', function () {
    $read = $this->admin->createToken('readonly', ['mcp:read'])->plainTextToken;
    $target = $this->ids + ['request_id' => (string) Str::uuid(), 'version' => mcpCall('get_task', $this->ids, false, $read)['version']];
    foreach (['start_task', 'submit_for_review', 'add_comment', 'create_task', 'update_task'] as $name) {
        mcpRpc('tools/call', ['name' => $name, 'arguments' => $target], $read)->assertJsonPath('error.code', -32602);
        mcpCall($name, $target + ['completed_at' => now()->toJSON()], true);
    }
    foreach (['group_id', 'billable', 'hidden_from_clients', 'project_id_override'] as $key) {
        mcpCall('update_task', $target + [$key => 1], true);
    }
    expect(Task::count())->toBe(1)->and($this->task->comments()->count())->toBe(0)
        ->and($this->task->refresh()->completed_at)->toBeNull();
});

it('keeps a missing or archived destination in place while posting one review', function () {
    $this->project->update(['mcp_review_group_id' => $group = $this->project->taskGroups()->create(['name' => 'QA'])->id]);
    $this->project->taskGroups()->find($group)->archive();
    $target = $this->ids + ['version' => mcpCall('get_task', $this->ids)['version']];
    expect(mcpCall('start_task', $target + ['request_id' => (string) Str::uuid()])['move'])->toBe('skipped');
    $submit = $target + ['request_id' => (string) Str::uuid(), 'summary' => 'The fix is ready for review.'];
    expect(mcpCall('submit_for_review', $submit)['move'])->toBe('skipped');
    mcpCall('submit_for_review', $submit);
    expect($this->task->refresh()->group_id)->toBe($this->group->id)
        ->and($this->task->comments()->count())->toBe(1);
    $this->task->update(['completed_at' => now()]);
    mcpCall('start_task', $this->ids + ['request_id' => (string) Str::uuid(), 'version' => mcpCall('get_task', $this->ids)['version']], true);
});

it('filters hidden tasks, changes to membership and project-scoped task numbers', function () {
    $other = createProjectWithTask($this->admin);
    $client = User::factory()->create();
    $client->assignRole('client');
    $client->clientCompanies()->attach($this->project->client_company_id);
    $secret = $client->createToken('client', ['mcp:read', 'mcp:write'])->plainTextToken;
    expect(mcpCall('search_tasks', ['number' => 1])['items'])->toHaveCount(2);
    expect(mcpCall('search_tasks', ['number' => 1], false, $secret)['items'])->toHaveCount(1);
    $project = ['project_id' => $this->project->id];
    mcpCall('get_task', $project + ['task_id' => $other['task']->id], true);
    mcpCall('get_activity', $project, true, $secret);
    mcpCall('update_task', $this->ids + ['name' => 'no', 'request_id' => (string) Str::uuid(), 'version' => mcpCall('get_task', $this->ids)['version']], true, $secret);
    $this->task->update(['hidden_from_clients' => true]);
    expect(mcpCall('get_project', $project, false, $secret)['groups'][0]['open'])->toBe(0);
    expect(mcpCall('search_tasks', [], false, $secret)['items'])->toBeEmpty();
    mcpCall('get_task', $this->ids, true, $secret);
    mcpCall('add_comment', $this->ids + ['content' => 'No access', 'request_id' => (string) Str::uuid()], true, $secret);
    $client->clientCompanies()->detach();
    mcpCall('get_project', $project, true, $secret);
    expect(mcpCall('list_projects', [], false, $secret)['items'])->toBeEmpty();
});

it('downloads files through both paths and checks current visibility on every read', function () {
    Storage::fake('attachments');
    $client = User::factory()->create();
    $client->assignRole('client');
    $this->project->users()->attach($client);
    $secret = $client->createToken('read', ['mcp:read'])->plainTextToken;
    $bytes = random_bytes(18140);
    $path = 'tasks/'.$this->task->id.'/internal.zip';
    Storage::disk('attachments')->put($path, $bytes);
    $file = $this->task->attachments()->create([
        'user_id' => $this->admin->id, 'name' => 'sample.zip', 'path' => $path,
        'type' => 'application/zip', 'size' => strlen($bytes),
    ]);
    $args = $this->ids + ['attachment_id' => $file->id];
    $metadata = mcpCall('read_attachment', $args, false, $secret);
    expect($metadata)->not->toHaveKey('path');
    $url = $metadata['download_url'];
    expect($url)->not->toContain($secret);
    $first = mcpCall('read_attachment', $args + ['offset' => 0], false, $secret);
    $second = mcpCall('read_attachment', $args + ['offset' => $first['next_offset']], false, $secret);
    expect(base64_decode($first['base64']).base64_decode($second['base64']))->toBe($bytes);
    Auth::forgetGuards();
    expect($this->withToken($secret)->get($url)->assertOk()->streamedContent())->toBe($bytes);
    $this->task->update(['hidden_from_clients' => true]);
    mcpCall('read_attachment', $args, true, $secret);
    $this->get($url)->assertNotFound();
    Auth::forgetGuards();
    $this->get('/task-attachments/'.$file->id.'/download', ['Accept' => 'application/json'])->assertUnauthorized();
});

it('selects overdue assigned work, preserves hidden follow-ups and attributes audits to the caller', function () {
    config(['audit.console' => true]);
    $this->task->update(['hidden_from_clients' => true, 'due_on' => today()->subDay(), 'assigned_to_user_id' => $this->admin->id]);
    $item = mcpCall('search_tasks', ['mine' => true, 'overdue' => true, 'completed' => false])['items'][0];
    $user = User::factory()->create();
    $user->assignRole('developer');
    $this->project->users()->attach($user);
    resetPermissionServiceCache();
    $secret = $user->createToken('dev', ['mcp:read', 'mcp:write'])->plainTextToken;
    mcpCall('update_task', $this->ids + ['version' => $item['version'], 'request_id' => (string) Str::uuid(), 'name' => 'Changed'], false, $secret);
    expect($this->task->audits()->latest('id')->first()->user_id)->toBe($user->id);
    $created = mcpCall('create_task', [
        'project_id' => $this->project->id, 'group_id' => $this->group->id,
        'name' => 'Follow-up', 'source_task_id' => $this->task->id, 'request_id' => (string) Str::uuid(),
    ], false, $secret);
    expect(Task::find($created['task_id'])->hidden_from_clients)->toBeTrue();
});

it('accepts only active project columns and preserves mappings on rename and restore', function () {
    $other = createProjectWithTask($this->admin);
    $group = $this->project->taskGroups()->create(['name' => 'Review']);
    $url = route('projects.update', $this->project);
    $fields = [
        'name' => 'Website redesign', 'client_company_id' => $this->project->client_company_id,
        'rate' => 0, 'users' => [], 'default_pricing_type' => 'hourly',
        'mcp_review_group_id' => $group->id, 'mcp_work_group_id' => $this->group->id,
    ];
    $this->putJson($url, ['mcp_work_group_id' => $other['group']->id] + $fields)
        ->assertUnprocessable()->assertJsonValidationErrors('mcp_work_group_id');
    $this->put($url, $fields)->assertSessionHasNoErrors();
    $group->update(['name' => 'Final checks']);
    $group->archive();
    $this->putJson($url, $fields)->assertUnprocessable()->assertJsonValidationErrors('mcp_review_group_id');
    $group->unArchive();
    $task = mcpCall('get_task', $this->ids);
    $result = mcpCall('submit_for_review', $this->ids + [
        'version' => $task['version'], 'request_id' => (string) Str::uuid(), 'summary' => 'All checks passed.',
    ]);
    expect($result['task']['group']['name'])->toBe('Final checks');
});

it('streams the original bytes for every supported file extension', function () {
    Storage::fake('attachments');
    $this->withToken($this->token->plainTextToken);
    foreach (TaskAttachmentService::extensions() as $extension) {
        $data = random_bytes(64);
        $path = "tasks/{$this->task->id}/sample.$extension";
        Storage::disk('attachments')->put($path, $data);
        $file = $this->task->attachments()->create([
            'user_id' => $this->admin->id, 'name' => "sample.$extension", 'path' => $path,
            'type' => 'application/octet-stream', 'size' => strlen($data),
        ]);
        Auth::forgetGuards();
        $url = route('mcp.download', [$this->project->id, $this->task->id, $file->id]);
        expect($this->get($url)->assertOk()->streamedContent())->toBe($data);
    }
});

it('rejects an untrusted origin and refuses a browser session on the file endpoint', function () {
    $this->postJson('/mcp', ['jsonrpc' => '2.0', 'method' => 'tools/list', 'id' => 1], [
        'Origin' => 'https://invalid.example', 'Authorization' => 'Bearer '.$this->token->plainTextToken,
    ])->assertForbidden();
    $this->get(route('mcp.download', [$this->project->id, $this->task->id, 1]))->assertUnauthorized();
});
