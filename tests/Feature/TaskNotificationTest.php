<?php

use App\Events\Task\CommentCreated;
use App\Events\Task\TaskCreated;
use App\Models\User;
use App\Notifications\CommentCreatedMentionedUserNotification;
use App\Notifications\CommentCreatedNotification;
use App\Notifications\TaskCreatedMentionedUserNotification;
use App\Notifications\TaskCreatedNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Str;

uses(RefreshDatabase::class);

beforeEach(function () {
    resetPermissionServiceCache();
    seedAccessControl();
    createOwnerCompany();
    $this->author = createAdmin();
    $this->actingAs($this->author);
    ['task' => $this->task, 'project' => $this->project] = createProjectWithTask();
    $this->mentioned = User::factory()->create(['name' => 'Ada Example']);
    $this->subscriber = User::factory()->create(['name' => 'Bob Example']);
    $this->project->users()->attach([$this->mentioned->id, $this->subscriber->id]);
    $this->task->subscribedUsers()->attach([$this->author->id, $this->mentioned->id, $this->subscriber->id]);
});

it('sends one notification per recipient, preferring mentions and excluding the author and outsiders',
    function (string $kind, string $mentionClass, string $subscriberClass) {
        $this->freezeTime();
        $outsider = User::factory()->create(['name' => 'Eve Outside']);
        $content = '<span class="mention" data-type="mention">@Ada Example</span> <span data-type="mention">@Eve Outside</span>';
        if ($kind === 'task') {
            $this->task->update(['description' => $content]);
            TaskCreated::dispatch($this->task);
        } else {
            CommentCreated::dispatch($this->task->comments()->create([
                'user_id' => $this->author->id, 'content' => $content,
            ]));
        }

        $url = route('projects.tasks.open', [$this->project, $this->task]);
        foreach ([[$this->mentioned, $mentionClass], [$this->subscriber, $subscriberClass]] as [$user, $class]) {
            $record = $user->unreadNotifications()->sole();
            expect($record->type)->toBe($class)
                ->and($record->data['task_id'])->toBe($this->task->id)
                ->and($record->data['link'])->toBe($url)
                ->and($record->data['title'])->toContain($this->author->name)
                ->and($record->data['subtitle'])->toContain($this->project->name);

            $notice = new $class($kind === 'task' ? $this->task : $this->task->comments()->sole());
            $notice->id = $record->id;
            $mail = $notice->toMail($user);
            expect($mail->actionUrl)->toBe($url)
                ->and($mail->subject)->toContain($this->project->name, $this->task->name)
                ->and($notice->withDelay($user)['mail']->equalTo(now()->addMinutes(5)))->toBeTrue()
                ->and($notice->viaQueues()['mail'])->toBe('email');
            expect($notice->shouldSend($user, 'mail'))->toBeTrue();
            $another = $record->replicate();
            $another->id = (string) Str::uuid();
            $another->save();
            $record->markAsRead();
            expect($notice->shouldSend($user, 'mail'))->toBeFalse();
        }
        expect($this->author->notifications()->count())->toBe(0)
            ->and($outsider->notifications()->count())->toBe(0);
    })->with([
        'task' => ['task', TaskCreatedMentionedUserNotification::class, TaskCreatedNotification::class],
        'comment' => ['comment', CommentCreatedMentionedUserNotification::class, CommentCreatedNotification::class],
    ]);

it('does not expose private comments or task descriptions to mentioned clients', function () {
    Notification::fake();
    $this->mentioned->assignRole('client');
    $content = '<span class="mention" data-type="mention">@Ada Example</span>';
    $this->task->update(['description' => $content, 'hidden_from_clients' => true]);
    TaskCreated::dispatch($this->task);
    CommentCreated::dispatch($this->task->comments()->create(['user_id' => $this->author->id, 'content' => $content]));

    Notification::assertNothingSentTo($this->mentioned);
    Notification::assertSentTo($this->subscriber, TaskCreatedNotification::class);
    Notification::assertSentTo($this->subscriber, CommentCreatedNotification::class);
});

it('isolates the inbox and both read operations by account', function () {
    TaskCreated::dispatch($this->task);
    $mine = $this->subscriber->unreadNotifications()->sole();
    $other = $this->mentioned->unreadNotifications()->sole();
    $this->actingAs($this->subscriber);
    $this->get(route('notifications'))->assertOk()->assertInertia(fn ($page) => $page
        ->has('inbox.items', 1)->where('inbox.items.0.id', $mine->id));
    $this->putJson(route('notifications.read', $other))->assertForbidden();
    $this->putJson(route('notifications.read.all'))->assertOk();

    expect($mine->fresh()->read_at)->not->toBeNull()
        ->and($other->fresh()->read_at)->toBeNull();
});

it('reminds the current assignee once before and once after the deadline', function () {
    $this->freezeTime();
    $this->subscriber->assignRole('developer');
    $this->task->update(['assigned_to_user_id' => $this->subscriber->id, 'due_on' => today()->addDay()]);
    $this->artisan('tasks:remind')->assertSuccessful();
    $this->artisan('tasks:remind')->assertSuccessful();
    $notice = $this->subscriber->notifications()->sole();
    expect($notice->data['title'])->toContain('Due tomorrow', $this->task->name)
        ->and($notice->data['link'])->toBe(route('projects.tasks.open', [$this->project, $this->task]));
    $this->travel(1)->day();
    $this->artisan('tasks:remind')->assertSuccessful();
    expect($this->subscriber->notifications()->count())->toBe(1);
    $this->travel(1)->day();
    $this->artisan('tasks:remind')->assertSuccessful();
    $this->artisan('tasks:remind')->assertSuccessful();
    expect($this->subscriber->notifications()->count())->toBe(2)
        ->and($this->subscriber->notifications()->first()->data['title'])->toContain('Overdue')
        ->and($this->mentioned->notifications()->count())->toBe(0);
});

it('skips completed, inaccessible, private and archived work when sending reminders', function () {
    $this->subscriber->assignRole('client');
    $this->task->update(['assigned_to_user_id' => $this->subscriber->id, 'due_on' => today()->subDay(), 'hidden_from_clients' => true]);
    $this->artisan('tasks:remind')->assertSuccessful();
    $this->task->update(['hidden_from_clients' => false, 'completed_at' => now()]);
    $this->artisan('tasks:remind')->assertSuccessful();
    $this->task->update(['completed_at' => null]);
    $this->project->users()->detach($this->subscriber);
    $this->artisan('tasks:remind')->assertSuccessful();
    $this->project->users()->attach($this->subscriber);
    $this->task->archive();
    $this->artisan('tasks:remind')->assertSuccessful();
    expect($this->subscriber->notifications()->count())->toBe(0);
});
