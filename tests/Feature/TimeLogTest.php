<?php

use App\Events\Task\TimeLogCreated;
use App\Events\Task\TimeLogDeleted;
use App\Models\TimeLog;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;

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

it('stores and deletes a time log', function () {
    Event::fake([TimeLogCreated::class, TimeLogDeleted::class]);

    $response = $this->postJson(route('projects.tasks.time-logs.store', [$this->project, $this->task]), [
        'minutes' => 45,
    ])->assertOk()
        ->assertJsonPath('timeLog.minutes', 45);

    $timeLog = TimeLog::find($response->json('timeLog.id'));

    expect($timeLog)->not->toBeNull()
        ->and($timeLog->user_id)->toBe($this->admin->id);

    $this->deleteJson(route('projects.tasks.time-logs.destroy', [$this->project, $this->task, $timeLog]))
        ->assertOk();

    expect(TimeLog::find($timeLog->id))->toBeNull();
    Event::assertDispatched(TimeLogCreated::class);
    Event::assertDispatched(TimeLogDeleted::class);
});

it('starts and stops a timer', function () {
    Event::fake([TimeLogCreated::class]);

    $response = $this->postJson(route('projects.tasks.time-logs.timer.start', [$this->project, $this->task]))
        ->assertOk();

    $timeLog = TimeLog::find($response->json('timeLog.id'));

    expect($timeLog->timer_start)->not->toBeNull()
        ->and($timeLog->minutes)->toBeNull();

    $this->travel(5)->minutes();

    $this->postJson(route('projects.tasks.time-logs.timer.stop', [$this->project, $this->task, $timeLog]))
        ->assertOk();

    $timeLog->refresh();

    expect($timeLog->timer_stop)->not->toBeNull()
        ->and($timeLog->minutes)->toBe(5);

    Event::assertDispatched(TimeLogCreated::class);
});

it('keeps a single running timer per person and task and stops it only once', function () {
    Event::fake([TimeLogCreated::class]);
    $start = route('projects.tasks.time-logs.timer.start', [$this->project, $this->task]);
    $id = $this->postJson($start)->assertOk()->json('timeLog.id');
    $this->travel(2)->minutes();
    $this->postJson($start)->assertOk()->assertJsonPath('timeLog.id', $id);
    expect($this->task->timeLogs()->count())->toBe(1);

    $stop = route('projects.tasks.time-logs.timer.stop', [$this->project, $this->task, $id]);
    $this->postJson($stop)->assertOk()->assertJsonPath('timeLog.minutes', 2);
    $this->travel(3)->minutes();
    $this->postJson($stop)->assertOk()->assertJsonPath('timeLog.minutes', 2);
    expect(TimeLog::find($id)->minutes)->toBe(2);
    Event::assertDispatchedTimes(TimeLogCreated::class, 1);
});

it('cannot stop or delete a time log through a different task', function () {
    ['task' => $otherTask] = createProjectWithTask();
    $log = $otherTask->timeLogs()->create(['user_id' => $this->admin->id, 'timer_start' => now()->timestamp]);
    $params = [$this->project, $this->task, $log];

    $this->postJson(route('projects.tasks.time-logs.timer.stop', $params))->assertNotFound();
    $this->deleteJson(route('projects.tasks.time-logs.destroy', $params))->assertNotFound();
    expect($log->fresh()->timer_stop)->toBeNull();
});

it('does not turn a manual entry into a timer', function () {
    $log = $this->task->timeLogs()->create(['user_id' => $this->admin->id, 'minutes' => 45]);
    $this->postJson(route('projects.tasks.time-logs.timer.stop', [$this->project, $this->task, $log]))
        ->assertUnprocessable();
    expect($log->fresh()->minutes)->toBe(45);
});

it('rejects manual minutes outside the storage range', function () {
    foreach ([-1, 0, 65536] as $minutes) {
        $this->postJson(route('projects.tasks.time-logs.store', [$this->project, $this->task]), compact('minutes'))
            ->assertUnprocessable()->assertJsonValidationErrors('minutes');
    }
});

it('does not allow even an admin to stop or delete another user’s timer', function () {
    $other = createAdmin();
    $log = $this->task->timeLogs()->create(['user_id' => $other->id, 'timer_start' => now()->timestamp]);
    $params = [$this->project, $this->task, $log];
    $this->postJson(route('projects.tasks.time-logs.timer.stop', $params))->assertForbidden();
    $this->deleteJson(route('projects.tasks.time-logs.destroy', $params))->assertForbidden();

    expect($log->fresh()->timer_stop)->toBeNull()
        ->and($log->fresh()->minutes)->toBeNull();
});

it('leaves a timer running when its elapsed minutes cannot be stored', function (int $minutes) {
    Event::fake([TimeLogCreated::class]);
    $log = $this->task->timeLogs()->create([
        'user_id' => $this->admin->id,
        'timer_start' => now()->subMinutes($minutes)->timestamp,
    ]);

    $this->postJson(route('projects.tasks.time-logs.timer.stop', [$this->project, $this->task, $log]))
        ->assertUnprocessable();

    expect($log->fresh()->timer_stop)->toBeNull()
        ->and($log->fresh()->minutes)->toBeNull();
    Event::assertNotDispatched(TimeLogCreated::class);
})->with(['future start' => -2, 'overflow' => 65536]);

it('shares only personal running timers on accessible active tasks', function () {
    $running = TimeLog::startTimer($this->task);
    $this->task->timeLogs()->create(['user_id' => createAdmin()->id, 'timer_start' => now()->timestamp]);
    $this->task->timeLogs()->create(['user_id' => $this->admin->id, 'minutes' => 50]);
    ['project' => $project, 'task' => $task] = createProjectWithTask();
    TimeLog::startTimer($task);
    $project->archive();

    $this->get(route('dashboard'))->assertInertia(fn ($page) => $page
        ->has('activeTimers', 1)->where('activeTimers.0.id', $running->id)
        ->where('activeTimers.0.name', $this->task->name));
});

it('records a work date and updates only the owner’s stopped time logs', function () {
    $data = ['minutes' => 45, 'description' => 'Review', 'work_date' => '2026-01-15'];
    $id = $this->postJson(route('projects.tasks.time-logs.store', [$this->project, $this->task]), $data)
        ->assertOk()->assertJsonPath('timeLog.work_date', '2026-01-15')->json('timeLog.id');

    $url = route('projects.tasks.time-logs.update', [$this->project, $this->task, $id]);
    $changes = ['minutes' => 75, 'description' => 'Revised', 'work_date' => '2026-01-14'];
    $this->patchJson($url, $changes)->assertOk();
    $this->assertDatabaseHas('time_logs', ['id' => $id] + $changes);
    $this->patchJson($url, ['work_date' => '2026-02-31', 'minutes' => 0, 'description' => str_repeat('a', 501)])
        ->assertJsonValidationErrors(['work_date', 'minutes', 'description']);
    $this->patchJson(route('projects.tasks.time-logs.update', [$this->project, $this->task, TimeLog::startTimer($this->task)]), $changes)
        ->assertUnprocessable();
    $this->actingAs(createAdmin())->patchJson($url, $data)->assertForbidden();
});
