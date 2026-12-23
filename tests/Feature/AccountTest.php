<?php

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;

uses(RefreshDatabase::class);

beforeEach(function () {
    // HTTP sink paths use storage_path() directly, even with a fake response.
    $storage = Storage::fake('profile');
    $storage->makeDirectory('app/public/avatars');
    $this->app->useStoragePath($storage->path(''));
    resetPermissionServiceCache();
    seedAccessControl();
    createOwnerCompany();
    $this->admin = createAdmin();
    $this->actingAs($this->admin);
});

it('updates the signed-in profile', function () {
    Http::fake([
        '*' => Http::response('', 404),
    ]);

    $this->get(route('account.profile.edit'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('Account/Profile/Edit'));

    $this->from(route('account.profile.edit'))
        ->put(route('account.profile.update'), [
            'job_title' => 'Director',
            'name' => 'Ada Admin',
            'phone' => '555-0142',
            'email' => 'ada.admin@gmail.com',
            'avatar' => '',
        ])->assertRedirect(route('account.profile.edit'))
        ->assertSessionHas('flash.title', 'User updated');

    expect($this->admin->fresh()->name)->toBe('Ada Admin')
        ->and($this->admin->fresh()->job_title)->toBe('Director')
        ->and($this->admin->fresh()->phone)->toBe('555-0142');
});

it('keeps the uploaded profile photo and password when editing personal details', function () {
    Storage::fake();
    $this->admin->update(['email' => 'profile@example.test']);
    $password = $this->admin->password;
    $details = [
        'name' => 'Alex Parker',
        'job_title' => 'Designer',
        'phone' => null,
        'email' => $this->admin->email,
    ];

    $this->put(route('account.profile.update'), $details + [
        'avatar' => UploadedFile::fake()->image('picture.png'),
    ])->assertSessionHasNoErrors();

    $path = "avatars/{$this->admin->id}.png";
    Storage::assertExists("public/{$path}");
    expect($this->admin->fresh()->avatar)->toBe("/storage/{$path}");

    $this->put(route('account.profile.update'), $details + [
        'avatar' => null,
        'password' => '',
        'password_confirmation' => '',
    ])->assertSessionHasNoErrors();

    expect($this->admin->fresh()->avatar)->toBe("/storage/{$path}")
        ->and($this->admin->fresh()->password)->toBe($password);
});

it('requires matching passwords before updating the signed-in account', function () {
    $this->admin->update(['avatar' => '/storage/avatars/profile.jpg', 'email' => 'profile@example.test']);
    $details = [
        'name' => 'Alex Parker',
        'job_title' => 'Designer',
        'phone' => null,
        'email' => $this->admin->email,
        'avatar' => null,
        'password' => 'new-test-password',
    ];

    $this->put(route('account.profile.update'), $details + ['password_confirmation' => 'different'])
        ->assertSessionHasErrors('password');

    $this->put(route('account.profile.update'), $details + ['password_confirmation' => $details['password']])
        ->assertSessionHasNoErrors();

    expect(Hash::check($details['password'], $this->admin->fresh()->password))->toBeTrue();
});

it('lists notifications and marks them read', function () {
    $first = $this->admin->notifications()->create([
        'id' => (string) Str::uuid(),
        'type' => 'App\\Notifications\\UserCreatedNotification',
        'data' => [
            'title' => 'Task assigned',
            'subtitle' => 'Homepage',
            'link' => '/dashboard',
        ],
    ]);

    $second = $this->admin->notifications()->create([
        'id' => (string) Str::uuid(),
        'type' => 'App\\Notifications\\UserCreatedNotification',
        'data' => [
            'title' => 'Comment added',
            'subtitle' => 'Looks good',
            'link' => '/dashboard',
        ],
    ]);

    $this->get(route('notifications'))
        ->assertOk()
        ->assertSee('Task assigned')
        ->assertSee('Comment added')
        ->assertInertia(fn (Assert $page) => $page->component('Account/Notifications/Index'));

    $this->putJson(route('notifications.read', $first))->assertOk();

    expect($first->fresh()->read_at)->not->toBeNull()
        ->and($second->fresh()->read_at)->toBeNull();

    $this->putJson(route('notifications.read.all'))->assertOk();

    expect($second->fresh()->read_at)->not->toBeNull();
});

it('counts unread notifications beyond the six shown in the header and uses the event time', function () {
    $events = collect(range(1, 8))->map(fn ($index) => $this->admin->notifications()->create([
        'id' => (string) Str::uuid(),
        'type' => 'App\\Notifications\\CommentCreatedNotification',
        'data' => [
            'title' => 'Comment '.$index,
            'subtitle' => 'Homepage',
            'link' => '/dashboard',
            'created_at' => now()->subYear(),
        ],
        'created_at' => now()->subMinutes($index),
        'read_at' => $index === 2 ? now() : null,
    ]));

    $this->get(route('dashboard'))->assertInertia(fn (Assert $page) => $page
        ->has('inbox.items', 6)
        ->where('inbox.items.0.type', 'CommentCreatedNotification')
        ->where('inbox.items.0.created_at', $events->first()->fresh()->created_at->toISOString())
        ->has('inbox.unreadIds', 7)
        ->where('inbox.unreadIds', fn ($ids) => $ids->contains($events->last()->id)));

    $this->putJson(route('notifications.read', $events->last()))->assertOk();
    $this->get(route('notifications'))->assertInertia(fn (Assert $page) => $page
        ->has('inbox.items', 8)
        ->has('inbox.unreadIds', 6)
        ->where('inbox.unreadIds', fn ($ids) => ! $ids->contains($events->last()->id)));

    $this->putJson(route('notifications.read.all'))->assertOk();
    $this->get(route('dashboard'))->assertInertia(fn (Assert $page) => $page
        ->has('inbox.items', 6)
        ->has('inbox.unreadIds', 0));
});

it('saves profile changes with or without a remote avatar', function (bool $offline) {
    $this->admin->update(['avatar' => null]);
    Http::fake(['unavatar.io/*' => $offline ? Http::failedConnection() : Http::response('avatar')]);

    $this->put(route('account.profile.update'), [
        'name' => 'Alex Parker', 'job_title' => 'Designer', 'phone' => null,
        'email' => $this->admin->email, 'avatar' => null,
    ])->assertSessionHasNoErrors();

    Http::assertSentCount(1);
    expect($this->admin->refresh()->name)->toBe('Alex Parker')
        ->and($this->admin->avatar)->toBe($offline ? null : "/storage/avatars/{$this->admin->id}.jpg");
})->with(['available' => false, 'offline' => true]);
