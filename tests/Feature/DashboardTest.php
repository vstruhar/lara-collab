<?php

use Illuminate\Foundation\Testing\RefreshDatabase;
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
        'task' => $this->task,
    ] = createProjectWithTask();
});

it('shows the dashboard with an overdue task', function () {
    $this->task->update([
        'assigned_to_user_id' => $this->admin->id,
        'due_on' => now()->subDay()->toDateString(),
    ]);

    $this->get(route('dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Dashboard/Index')
            ->has('projects', 1)
            ->has('overdueTasks', 1)
            ->has('recentlyAssignedTasks')
            ->has('recentComments'));
});

it('shows tasks assigned to the current user', function () {
    $this->task->update(['assigned_to_user_id' => $this->admin->id]);

    $this->get(route('my-work.tasks.index'))
        ->assertOk()
        ->assertSee('Homepage')
        ->assertInertia(fn (Assert $page) => $page->component('MyWork/Tasks/Index'));
});

it('shows the activity feed', function () {
    $this->get(route('my-work.activity.index'))
        ->assertOk()
        ->assertSee('Homepage')
        ->assertInertia(fn (Assert $page) => $page->component('MyWork/Activity/Index'));
});

it('returns the requested dropdown values', function () {
    $this->getJson(route('dropdown.values', [
        'users' => true,
        'clients' => true,
        'mentionProjectUsers' => true,
        'projectId' => $this->project->id,
    ]))
        ->assertOk()
        ->assertJsonFragment(['label' => $this->admin->name])
        ->assertJsonPath('mentionProjectUsers.0', $this->admin->name)
        ->assertJsonStructure(['users', 'clients', 'mentionProjectUsers']);
});

it('shows the ten newest assignments first on the dashboard', function () {
    $this->task->update(['assigned_to_user_id' => $this->admin->id]);
    $this->task->updateQuietly(['assigned_at' => now()->subDay()]);

    foreach (range(2, 11) as $number) {
        $task = $this->task->replicate();
        $task->number = $number;
        $task->name = "Task $number";
        $task->save();
        $task->updateQuietly(['assigned_at' => now()->subHours(12 - $number)]);
    }

    $this->get(route('dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('recentlyAssignedTasks', 10)
            ->where('recentlyAssignedTasks.0.name', 'Task 11')
            ->where('recentlyAssignedTasks.9.name', 'Task 2'));
});
