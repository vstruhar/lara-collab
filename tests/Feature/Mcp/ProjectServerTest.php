<?php

use App\Events\Task\TaskUpdated;
use App\Models\Label;
use App\Models\Task;
use App\Models\User;
use App\Notifications\CommentCreatedNotification;
use App\Services\TaskAttachmentService;
use Illuminate\Console\Scheduling\CallbackEvent;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

uses(RefreshDatabase::class);

beforeEach(function () {
    config(['audit.console' => true]);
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

it('initializes over HTTP, lists all tools, and returns scoped task details', function () {
    mcpRpc('initialize', ['protocolVersion' => '2025-06-18', 'capabilities' => (object) [], 'clientInfo' => ['name' => 'test', 'version' => '1']])
        ->assertOk()->assertJsonPath('result.serverInfo.name', 'Project tasks');
    $tools = mcpRpc('tools/list')->assertOk()->assertJsonCount(22, 'result.tools')
        ->assertJsonMissingPath('result.nextCursor')->json('result.tools');
    $delete = collect($tools)->firstWhere('name', 'delete_subtask');
    expect($delete['annotations']['destructiveHint'])->toBeTrue();
    expect(mcpCall('list_projects', [])['items'][0]['id'])->toBe($this->project->id);
    expect(mcpCall('get_project', ['project_id' => $this->project->id])['groups'][0]['open'])->toBe(1);
    expect(mcpCall('search_tasks', ['number' => 1])['items'][0]['name'])->toBe('Homepage');
    $task = mcpCall('get_task', $this->ids);
    expect($task)->toHaveKeys(['version', 'labels', 'comments', 'history', 'attachments', 'subtasks'])
        ->toHaveKeys(['time_logs', 'billable', 'fixed_price']);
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
    expect(array_column(mcpCall('get_task', $this->ids)['history']['data'], 'field'))->toContain('comment', 'group_id');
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
    expect(array_column(mcpCall('get_task', $target)['history']['data'], 'field'))->toContain('description', 'assigned_to_user_id', 'labels', 'due_on', 'comment');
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

it('denies all writes with read-only credentials and blocks arbitrary fields', function () {
    $read = $this->admin->createToken('readonly', ['mcp:read'])->plainTextToken;
    $target = $this->ids + ['request_id' => (string) Str::uuid(), 'version' => mcpCall('get_task', $this->ids, false, $read)['version']];
    foreach (['set_task_completion', 'set_task_archived', 'move_task', 'manage_time_log', 'upload_attachment', 'delete_attachment', 'start_task', 'submit_for_review', 'add_comment', 'create_task', 'update_task',
        'create_subtask', 'update_subtask', 'set_subtask_completion', 'delete_subtask', 'reorder_subtasks'] as $name) {
        mcpRpc('tools/call', ['name' => $name, 'arguments' => $target], $read)->assertJsonPath('error.code', -32602);
        mcpCall($name, $target + ['completed_at' => now()->toJSON()], true);
    }
    foreach (['archived_at', 'invoice_id', 'created_by_user_id', 'project_id_override'] as $key) {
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
    config(['audit.console' => true]);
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
    $done = $this->project->taskGroups()->create(['name' => 'Shipped']);
    $url = route('projects.update', $this->project);
    $fields = [
        'name' => 'Website redesign', 'client_company_id' => $this->project->client_company_id,
        'rate' => 0, 'users' => [], 'default_pricing_type' => 'hourly',
        'mcp_review_group_id' => $group->id, 'mcp_work_group_id' => $this->group->id,
        'mcp_done_group_id' => $done->id,
    ];
    $this->putJson($url, ['mcp_work_group_id' => $other['group']->id, 'mcp_done_group_id' => $other['group']->id] + $fields)
        ->assertUnprocessable()->assertJsonValidationErrors(['mcp_work_group_id', 'mcp_done_group_id']);
    $this->put($url, $fields)->assertSessionHasNoErrors();
    $group->update(['name' => 'Final checks']);
    $group->archive();
    $done->archive();
    $this->putJson($url, $fields)->assertUnprocessable()->assertJsonValidationErrors(['mcp_review_group_id', 'mcp_done_group_id']);
    expect(mcpCall('get_project', ['project_id' => $this->project->id])['done_group_id'])->toBeNull();
    $group->unArchive();
    $done->unArchive();
    expect(mcpCall('get_project', ['project_id' => $this->project->id])['done_group_id'])->toBe($done->id);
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

it('manages ordered subtasks over MCP with safe retries, progress and live updates', function () {
    config(['audit.console' => true]);
    Event::fake([TaskUpdated::class]);
    $read = $this->admin->createToken('viewer', ['mcp:read'])->plainTextToken;
    $version = mcpCall('get_task', $this->ids, false, $read)['version'];
    $write = function (string $tool, array $fields, bool $retry = false) use (&$version) {
        $args = $this->ids + ['request_id' => (string) Str::uuid(), 'version' => $version] + $fields;
        $result = mcpCall($tool, $args);
        expect($result['task']['version'])->not->toBe($version);
        $version = $result['task']['version'];
        if ($retry) {
            expect(mcpCall($tool, $args)['replayed'])->toBeTrue();
        }

        return $result;
    };

    $first = $write('create_subtask', ['name' => 'Draft', 'assigned_to_user_id' => $this->admin->id], true);
    $a = $first['subtask_id'];
    expect($first['task']['subtasks'][0]['assignee']['id'])->toBe($this->admin->id);
    $second = $write('create_subtask', ['name' => 'Publish']);
    $b = $second['subtask_id'];
    $target = ['subtask_id' => $a];
    $edit = $write('update_subtask', $target + ['name' => 'Review', 'assigned_to_user_id' => null]);
    expect($edit['task']['subtasks'][0]['assignee'])->toBeNull();
    $write('update_subtask', $target + ['assigned_to_user_id' => $this->admin->id]);
    $write('reorder_subtasks', ['ids' => [$b, $a]]);
    $write('set_subtask_completion', $target + ['completed' => true]);
    $write('set_subtask_completion', ['subtask_id' => $b, 'completed' => true]);
    $task = mcpCall('get_task', $this->ids, false, $read);
    expect(array_column($task['subtasks'], 'name'))->toBe(['Publish', 'Review'])
        ->and($task['subtasks'][1]['completed'])->toBeTrue()
        ->and($task['subtasks'][1]['assignee']['id'])->toBe($this->admin->id)
        ->and($task['completed_subtask_count'])->toBe(2)
        ->and($task['completed_at'])->toBeNull()
        ->and(mcpCall('search_tasks', [])['items'][0]['version'])->toBe($version);

    $write('set_subtask_completion', $target + ['completed' => false]);
    $deleted = $write('delete_subtask', ['subtask_id' => $b], true);
    expect($deleted['task']['subtask_count'])->toBe(1)
        ->and($deleted['task']['completed_subtask_count'])->toBe(0)
        ->and($this->task->subtasks()->sole()->id)->toBe($a);
    Event::assertDispatchedTimes(TaskUpdated::class, 9);
    Event::assertDispatched(TaskUpdated::class, fn ($e) => $e->property === 'subtasks' && $e->value[0]['id'] === $b);
    $history = mcpCall('get_task', $this->ids, false, $read)['history']['data'];
    expect(collect($history)->where('field', 'subtask'))->toHaveCount(8)
        ->and($history[0]['type'])->toBe('subtask_deleted')
        ->and($history[0]['old']['name'])->toBe('Publish')
        ->and($history[0]['user']['id'])->toBe($this->admin->id);
});

it('rejects stale, cross-task and invalid checklist changes', function () {
    $other = createProjectWithTask($this->admin)['task'];
    $foreign = $other->subtasks()->create(['name' => 'Other', 'order_column' => 1]);
    $item = $this->task->subtasks()->create(['name' => 'First', 'order_column' => 1]);
    $target = $this->ids + ['request_id' => (string) Str::uuid(), 'version' => mcpCall('get_task', $this->ids)['version']];
    mcpCall('create_subtask', $target + ['name' => '  '], true);
    mcpCall('create_subtask', $target + ['name' => 'Outside', 'assigned_to_user_id' => User::factory()->create()->id], true);
    mcpCall('update_subtask', $target + ['subtask_id' => $item->id], true);
    mcpCall('update_subtask', $target + ['subtask_id' => $foreign->id, 'name' => 'Wrong'], true);
    mcpCall('set_subtask_completion', $target + ['subtask_id' => $foreign->id, 'completed' => true], true);
    mcpCall('delete_subtask', $target + ['subtask_id' => $foreign->id], true);
    mcpCall('reorder_subtasks', $target + ['ids' => [$foreign->id]], true);
    mcpCall('reorder_subtasks', $target + ['ids' => [$item->id, $item->id]], true);
    $item->update(['name' => 'Updated on the board']);
    mcpCall('delete_subtask', $target + ['subtask_id' => $item->id], true);
    expect($this->task->subtasks()->sole()->name)->toBe('Updated on the board')
        ->and($foreign->fresh()->completed_at)->toBeNull();
});

it('checks current subtask permissions, client visibility and hidden-task assignees', function () {
    $client = User::factory()->create()->assignRole('client');
    $editor = User::factory()->create()->givePermissionTo('view project', 'view tasks', 'edit task');
    $this->project->users()->attach([$client->id, $editor->id]);
    $secret = $editor->createToken('editor', ['mcp:read', 'mcp:write'])->plainTextToken;
    $clientToken = $client->createToken('client', ['mcp:read', 'mcp:write'])->plainTextToken;
    $this->task->update(['hidden_from_clients' => true]);
    $args = $this->ids + ['request_id' => (string) Str::uuid(), 'version' => mcpCall('get_task', $this->ids)['version'], 'name' => 'Internal'];
    mcpCall('create_subtask', $args + ['assigned_to_user_id' => $client->id], true);
    $created = mcpCall('create_subtask', $args, false, $secret);
    $target = $this->ids + ['request_id' => (string) Str::uuid(), 'version' => $created['task']['version']];
    $id = $created['subtask_id'];
    mcpCall('set_subtask_completion', $target + ['subtask_id' => $id, 'completed' => true], true, $secret);
    mcpCall('reorder_subtasks', $target + ['ids' => [$id]], true, $secret);
    mcpCall('get_task', $this->ids, true, $clientToken);
    mcpCall('delete_subtask', $target + ['subtask_id' => $id], true, $clientToken);
    $editor->revokePermissionTo('edit task');
    mcpCall('create_subtask', $args, true, $secret);
    expect($this->task->subtasks()->sole()->completed_at)->toBeNull();
});

it('creates a task and its checklist together and validates every draft before saving', function () {
    config(['audit.console' => true]);
    $args = [
        'project_id' => $this->project->id, 'group_id' => $this->group->id,
        'request_id' => (string) Str::uuid(), 'name' => 'Release',
        'subtasks' => [['name' => 'Review', 'completed' => true], ['name' => 'Ship', 'assigned_to_user_id' => $this->admin->id]],
    ];
    mcpCall('create_task', ['subtasks' => [['name' => 'Review'], ['name' => 'Ship', 'task_id' => $this->task->id]]] + $args, true);
    expect(Task::count())->toBe(1);
    $result = mcpCall('create_task', $args);
    expect($result['task']['subtasks'][0]['completed'])->toBeTrue()
        ->and($result['task']['subtasks'][1]['assignee']['id'])->toBe($this->admin->id)
        ->and($result['task']['completed_at'])->toBeNull()
        ->and(mcpCall('create_task', $args)['replayed'])->toBeTrue()
        ->and(Task::count())->toBe(2);
    $history = mcpCall('get_task', ['project_id' => $this->project->id, 'task_id' => $result['task_id']])['history']['data'];
    expect(array_column($history, 'type'))->toBe(['subtask_created', 'subtask_created', 'created'])
        ->and($history[0]['new']['assignee']['id'])->toBe($this->admin->id)
        ->and($history[1]['new']['completed'])->toBeTrue();
});

function mcpChange(string $tool, array $fields): array
{
    $ids = test()->ids;
    $args = $ids + ['version' => mcpCall('get_task', $ids)['version'], 'request_id' => (string) Str::uuid()] + $fields;
    $result = mcpCall($tool, $args);
    expect(mcpCall($tool, $args)['replayed'])->toBeTrue();

    return $result;
}

it('keeps separate attributed MCP history through immediate reversals and archive retries', function () {
    mcpChange('update_task', ['name' => 'Updated']);
    mcpChange('update_task', ['name' => 'Homepage']);
    mcpChange('set_task_completion', ['completed' => true]);
    mcpChange('set_task_completion', ['completed' => false]);
    mcpChange('set_task_archived', ['archived' => true]);
    expect(mcpCall('search_tasks', ['archived' => true])['items'][0]['task_id'])->toBe($this->task->id)
        ->and(mcpCall('search_tasks', [])['items'])->toBeEmpty();
    mcpChange('set_task_archived', ['archived' => false]);
    $history = collect(mcpCall('get_task', $this->ids)['history']['data'])->where('mcp', true);
    expect($history->pluck('type')->all())->toBe(['restored', 'archived', 'reopened', 'completed', 'updated', 'updated'])
        ->and($history->pluck('user.id')->unique()->all())->toBe([$this->admin->id]);
});

it('records billing, subscribers, visibility, comments and board position', function () {
    $group = $this->project->taskGroups()->create(['name' => 'Development'])->id;
    mcpChange('update_task', ['estimation' => 2.25, 'pricing_type' => 'fixed', 'fixed_price' => 1005,
        'hidden_from_clients' => true, 'billable' => false, 'subscribed_users' => [$this->admin->id]]);
    mcpChange('move_task', ['group_id' => $group, 'position' => 1]);
    mcpCall('add_comment', $this->ids + ['request_id' => (string) Str::uuid(), 'content' => 'Progress update']);
    $task = mcpCall('get_task', $this->ids);
    expect($task['fixed_price'])->toBe(1005)
        ->and($task['group']['id'])->toBe($group)
        ->and($task['subscribed_users'])->toBe([$this->admin->id])
        ->and(array_column($task['history']['data'], 'field'))->toContain('comment', 'position', 'group_id', 'subscribed_users', 'hidden_from_clients', 'pricing_type', 'fixed_price', 'billable', 'estimation');
});

it('logs each manual time, timer and file action only once', function () {
    Storage::fake(TaskAttachmentService::DISK);
    $log = mcpChange('manage_time_log', ['action' => 'add', 'minutes' => 15]);
    mcpChange('manage_time_log', ['action' => 'delete', 'time_log_id' => $log['time_log_id']]);
    $timer = mcpChange('manage_time_log', ['action' => 'start']);
    $this->travel(120)->seconds();
    mcpChange('manage_time_log', ['action' => 'stop', 'time_log_id' => $timer['time_log_id']]);
    expect($this->task->timeLogs()->sole()->minutes)->toBe(2);
    $file = mcpChange('upload_attachment', ['filename' => 'steps.txt', 'base64' => base64_encode('Steps for testing')]);
    $path = $this->task->attachments()->sole()->path;
    Storage::disk(TaskAttachmentService::DISK)->assertExists($path);
    mcpChange('delete_attachment', ['attachment_id' => $file['attachment_id']]);
    Storage::disk(TaskAttachmentService::DISK)->assertMissing($path);
    $history = collect(mcpCall('get_task', $this->ids)['history']['data'])->where('mcp', true);
    expect($history->pluck('field')->all())->toBe(['attachment', 'attachment', 'time_log', 'time_log', 'time_log', 'time_log']);
});

it('enforces task permissions, history privacy and active project boundaries', function () {
    $editor = User::factory()->create()->givePermissionTo('view project', 'view tasks', 'edit task');
    $this->project->users()->attach($editor);
    $secret = $editor->createToken('editor', ['mcp:read', 'mcp:write'])->plainTextToken;
    $other = createProjectWithTask($this->admin);
    mcpChange('manage_time_log', ['action' => 'add', 'minutes' => 10]);
    mcpCall('add_comment', $this->ids + ['request_id' => (string) Str::uuid(), 'content' => 'Testing permissions']);
    $view = mcpCall('get_task', $this->ids, false, $secret);
    expect($view)->not->toHaveKeys(['time_logs', 'billable', 'fixed_price', 'comments'])
        ->and(array_column($view['history']['data'], 'field'))->not->toContain('time_log', 'comment');
    $args = $this->ids + ['request_id' => (string) Str::uuid(), 'version' => $view['version']];
    mcpCall('set_task_completion', $args + ['completed' => true], true, $secret);
    mcpCall('set_task_archived', $args + ['archived' => true], true, $secret);
    mcpCall('manage_time_log', $args + ['action' => 'start'], true, $secret);
    mcpCall('update_task', $args + ['billable' => false], true, $secret);
    mcpCall('move_task', $args + ['position' => 1], true, $secret);
    mcpCall('update_task', $args + ['group_id' => $other['group']->id], true);
    mcpCall('move_task', $args + ['group_id' => $other['group']->id, 'position' => 1], true);
    config(['audit.enabled' => false]);
    mcpCall('update_task', $args + ['name' => 'Untracked change'], true);
    expect($this->task->refresh()->name)->toBe('Homepage');
});

it('reorders a column and returns its new board order', function () {
    $other = mcpCall('create_task', ['project_id' => $this->project->id, 'group_id' => $this->group->id,
        'request_id' => (string) Str::uuid(), 'name' => 'Second', 'pricing_type' => 'fixed', 'fixed_price' => 1234]);
    expect(Task::find($other['task_id'])->fixed_price)->toBe(1234);
    $column = ['group_id' => $this->group->id];
    $before = array_column(mcpCall('search_tasks', $column)['items'], 'task_id');
    mcpChange('move_task', ['position' => $before[0] === $this->task->id ? 2 : 1]);
    expect(array_column(mcpCall('search_tasks', $column)['items'], 'task_id'))->toBe(array_reverse($before))
        ->and(mcpCall('get_task', $this->ids)['history']['data'][0]['type'])->toBe('reordered');
});

it('serves the adapter and validates connection details without creating a token', function () {
    $this->get(route('account.mcp.adapter'))->assertOk()->assertDownload('mcp-stdio.mjs');
    $this->postJson(route('account.mcp.store'), ['name' => str_repeat('x', 81), 'mode' => 'admin'])
        ->assertJsonValidationErrors(['name', 'mode'])->assertJsonMissingPath('trace');
    expect($this->admin->tokens()->count())->toBe(1);
});

it('filters archived work separately and includes both inclusive date boundaries', function () {
    $this->freezeTime();
    $day = today()->toDateString();
    $this->task->update(['due_on' => $day]);
    $other = $this->task->replicate();
    $other->fill(['due_on' => today()->subDay(), 'number' => 2])->save();
    $filters = ['due_from' => $day, 'due_to' => $day, 'overdue' => false, 'completed' => false];

    expect(array_column(mcpCall('search_tasks', $filters)['items'], 'task_id'))->toBe([$this->task->id]);
    $this->task->archive();
    expect(mcpCall('search_tasks', $filters)['items'])->toBeEmpty()
        ->and(array_column(mcpCall('search_tasks', $filters + ['archived' => true])['items'], 'task_id'))
        ->toBe([$this->task->id]);
});

it('withholds comment activity from a project viewer without comment permission', function () {
    $viewer = User::factory()->create()->givePermissionTo('view projects', 'view project', 'view tasks', 'view activities');
    $this->project->users()->attach($viewer);
    $secret = $viewer->createToken('reader', ['mcp:read'])->plainTextToken;
    $this->freezeTime();
    $comment = $this->task->comments()->create(['user_id' => $this->admin->id, 'content' => 'Review pending']);
    $entry = $comment->activities()->create([
        'project_id' => $this->project->id, 'user_id' => $this->admin->id,
        'title' => 'Comment added', 'subtitle' => 'Review pending',
    ]);
    $args = ['project_id' => $this->project->id, 'from' => today()->toDateString(), 'to' => today()->toDateString()];
    expect(array_column(mcpCall('get_activity', $args)['items'], 'id'))->toContain($entry->id)
        ->and(array_column(mcpCall('get_activity', $args, false, $secret)['items'], 'id'))->not->toContain($entry->id);
});

it('rejects invalid edits and moves without changing the task or consuming the request ID', function () {
    $this->task->update(['pricing_type' => 'hourly']);
    $version = mcpCall('get_task', $this->ids)['version'];
    $args = $this->ids + ['version' => $version, 'request_id' => (string) Str::uuid()];
    foreach ([[], ['fixed_price' => 1500], ['description' => '<p> </p>'], ['due_on' => 'tomorrow']] as $fields) {
        mcpCall('update_task', $args + $fields, true);
    }
    mcpCall('move_task', $args + ['position' => 2], true);
    expect(mcpCall('get_task', $this->ids)['version'])->toBe($version);
    $result = mcpCall('update_task', $args + ['group_id' => $this->group->id, 'name' => 'Corrected']);
    expect($result['replayed'])->toBeFalse()->and($this->task->fresh()->name)->toBe('Corrected');
});

it('does not duplicate history when starting work in the configured column or moving to the same position', function () {
    $this->project->update(['mcp_work_group_id' => $this->group->id]);
    $before = $this->task->audits()->count();
    expect(mcpChange('start_task', [])['move'])->toBe('already_in_column');
    mcpChange('move_task', ['position' => 1]);
    expect($this->task->audits()->count())->toBe($before);
});

it('rejects stopping manual entries and malformed uploads without writing data', function () {
    Storage::fake('attachments');
    $log = $this->task->timeLogs()->create(['user_id' => $this->admin->id, 'minutes' => 40]);
    $args = $this->ids + [
        'version' => mcpCall('get_task', $this->ids)['version'], 'request_id' => (string) Str::uuid(),
    ];
    mcpCall('manage_time_log', $args + ['action' => 'stop', 'time_log_id' => $log->id], true);
    mcpCall('upload_attachment', $args + ['filename' => 'work.txt', 'base64' => 'invalid!'], true);
    expect($log->fresh()->minutes)->toBe(40)
        ->and($log->fresh()->timer_stop)->toBeNull()
        ->and($this->task->attachments()->count())->toBe(0)
        ->and(Storage::disk('attachments')->allFiles())->toBe([]);
});

it('previews small attachments, detects missing bytes and rejects offsets beyond the file', function (string $mime, string $type) {
    Storage::fake('attachments');
    Storage::fake('public');
    $bytes = match ($type) {
        'image' => UploadedFile::fake()->image('pixel.png', 1, 1)->get(),
        'resource' => '%PDF-1.4 example',
        'text' => 'A short note ✨',
    };
    $path = "tasks/{$this->task->id}/sample";
    $file = $this->task->attachments()->create([
        'user_id' => $this->admin->id, 'name' => 'sample', 'path' => $path,
        'type' => $mime, 'size' => strlen($bytes),
    ]);
    $args = $this->ids + ['attachment_id' => $file->id];
    mcpCall('read_attachment', $args, true);
    Storage::disk('attachments')->put($path, $bytes);
    mcpCall('read_attachment', $args + ['offset' => strlen($bytes)], true);
    $preview = mcpCall('read_attachment', $args);
    if ($type === 'text') {
        expect($preview['text'])->toBe($bytes);
    } else {
        expect($preview[1]['type'])->toBe($type)
            ->and($type === 'image' ? $preview[1]['data'] : $preview[1]['resource']['blob'])->toBe(base64_encode($bytes));
    }
})->with([['text/plain', 'text'], ['image/png', 'image'], ['application/pdf', 'resource']]);

it('prunes only expired retry receipts during daily maintenance', function () {
    $this->freezeTime();
    mcpChange('update_task', ['name' => 'First change']);
    $this->travel(1)->hour();
    mcpChange('update_task', ['name' => 'Second change']);
    $this->travel(23)->hours();
    $receipts = DB::table('mcp_write_receipts')->orderBy('expires_at');
    $ids = $receipts->pluck('request_id');
    expect($ids)->toHaveCount(2);

    $schedule = app(Schedule::class);
    $cleanup = collect($schedule->events())->sole(fn ($event) => $event instanceof CallbackEvent);
    $cleanup->run(app());

    expect($receipts->pluck('request_id')->all())->toBe([$ids->last()]);
});

it('scopes searches to accessible projects and refuses client visibility changes', function () {
    $client = User::factory()->create()->assignRole('client')->givePermissionTo('edit task');
    $this->project->users()->attach($client);
    $foreign = createProjectWithTask();
    $secret = $client->createToken('client', ['mcp:read', 'mcp:write'])->plainTextToken;
    mcpCall('search_tasks', ['project_id' => $foreign['project']->id], true, $secret);
    $page = mcpCall('search_tasks', ['project_id' => $this->project->id], false, $secret);
    expect(array_column($page['items'], 'task_id'))->toBe([$this->task->id]);

    mcpCall('update_task', $this->ids + [
        'request_id' => (string) Str::uuid(), 'version' => $page['items'][0]['version'], 'hidden_from_clients' => true,
    ], true, $secret);
    expect($this->task->fresh()->hidden_from_clients)->toBeFalse();
});

it('keeps a task archived until its column is restored', function () {
    $result = mcpChange('set_task_archived', ['archived' => true]);
    $this->group->archive();
    mcpCall('set_task_archived', $this->ids + [
        'archived' => false, 'version' => $result['task']['version'], 'request_id' => (string) Str::uuid(),
    ], true);
    expect($this->task->fresh()->isArchived())->toBeTrue();
});

it('filters internal comments from client MCP reads on shared tasks', function () {
    $this->task->comments()->create(['user_id' => $this->admin->id, 'content' => 'Internal review', 'internal' => true]);
    $client = User::factory()->create()->assignRole('client');
    $client->clientCompanies()->attach($this->project->client_company_id);
    $secret = $client->createToken('agent', ['mcp:read'])->plainTextToken;
    expect(mcpCall('get_task', $this->ids)['comments']['items'][0]['internal'])->toBeTrue()
        ->and(mcpCall('get_task', $this->ids, false, $secret)['comments']['items'])->toBeEmpty();
});
