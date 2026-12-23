<?php

use App\Models\User;
use App\Notifications\UserCreatedNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

uses(RefreshDatabase::class);

beforeEach(function () {
    resetPermissionServiceCache();
    seedAccessControl();
    createOwnerCompany();
    $this->admin = createAdmin();
    $this->actingAs($this->admin);
});

it('lists users and opens the forms', function () {
    $this->get(route('users.index'))
        ->assertOk()
        ->assertSee($this->admin->name)
        ->assertInertia(fn (Assert $page) => $page->component('Users/Index'));

    $this->get(route('users.create'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('Users/Form'));
});

it('filters team members by role without including client accounts', function () {
    $role = $this->admin->roles()->firstOrFail();
    User::factory()->create()->assignRole($role, 'client');
    $former = User::factory()->create()->assignRole($role);
    $former->archive();
    User::factory()->create();

    $this->get(route('users.index', ['role' => $role->id]))
        ->assertInertia(fn (Assert $page) => $page
            ->where('counts.active', 1)
            ->where('counts.archived', 1)
            ->where('items.data.0.id', $this->admin->id));
});

it('creates a user with an avatar', function () {
    Notification::fake();
    Storage::fake();

    $this->post(route('users.store'), [
        'job_title' => 'Designer',
        'name' => 'Grace Hopper',
        'phone' => '555-0101',
        'rate' => 40,
        'email' => 'grace.hopper@gmail.com',
        'password' => 'password',
        'password_confirmation' => 'password',
        'roles' => ['developer'],
        'avatar' => UploadedFile::fake()->image('avatar.jpg'),
    ])->assertRedirect(route('users.index'))
        ->assertSessionHas('flash.title', 'User created');

    $user = User::where('email', 'grace.hopper@gmail.com')->first();

    expect($user)->not->toBeNull()
        ->and($user->rate)->toBe(4000)
        ->and($user->hasRole('developer'))->toBeTrue()
        ->and($user->avatar)->toBe("/storage/avatars/{$user->id}.jpg");

    Notification::assertSentTo($user, UserCreatedNotification::class);
    Storage::assertExists("public/avatars/{$user->id}.jpg");
});

it('updates a user', function () {
    Notification::fake();
    Storage::fake();

    $this->post(route('users.store'), [
        'job_title' => 'Designer',
        'name' => 'Grace Hopper',
        'phone' => '555-0101',
        'rate' => 40,
        'email' => 'grace.hopper@gmail.com',
        'password' => 'password',
        'password_confirmation' => 'password',
        'roles' => ['developer'],
        'avatar' => UploadedFile::fake()->image('avatar.jpg'),
    ]);

    $user = User::where('email', 'grace.hopper@gmail.com')->first();

    $this->get(route('users.edit', $user))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('Users/Form'));

    $this->put(route('users.update', $user), [
        'job_title' => 'Lead Designer',
        'name' => 'Grace Updated',
        'phone' => '555-0199',
        'rate' => 50,
        'email' => 'grace.hopper@gmail.com',
        'roles' => ['designer'],
        'avatar' => '',
    ])->assertRedirect(route('users.index'))
        ->assertSessionHas('flash.title', 'User updated');

    $user->refresh();

    expect($user->name)->toBe('Grace Updated')
        ->and($user->job_title)->toBe('Lead Designer')
        ->and($user->rate)->toBe(5000)
        ->and($user->hasRole('designer'))->toBeTrue();
});

it('archives and restores a user', function () {
    $user = User::factory()->create();
    $user->assignRole('developer');

    $this->from(route('users.index'))
        ->delete(route('users.destroy', $user))
        ->assertRedirect()
        ->assertSessionHas('flash.title', 'User archived');

    expect(User::withArchived()->find($user->id)->archived_at)->not->toBeNull();

    $this->from(route('users.index'))
        ->post(route('users.restore', $user->id))
        ->assertRedirect(route('users.index'))
        ->assertSessionHas('flash.title', 'User restored');

    expect(User::find($user->id))->not->toBeNull();
});

it('keeps the current account active when archiving oneself', function () {
    $this->delete(route('users.destroy', $this->admin))
        ->assertRedirect(route('users.index'))->assertSessionHas('flash.type', 'warning');
    expect(User::findOrFail($this->admin->id)->archived_at)->toBeNull();
});

it('filters team members without roles and excludes credentials from the directory', function () {
    $user = User::factory()->create();
    User::factory()->create()->assignRole('client');
    $this->get(route('users.index', ['role' => 'none']))->assertInertia(fn (Assert $page) => $page
        ->has('items.data', 1)->where('items.data.0.id', $user->id)
        ->missing('items.data.0.password')->missing('items.data.0.remember_token'));
});

it('updates a team password and replacement avatar while retaining the existing rate', function () {
    Storage::fake();
    $user = User::factory()->create(['rate' => 4567, 'avatar' => '/storage/avatars/old.png']);
    $this->put(route('users.update', $user), [
        'name' => $user->name, 'email' => 'replace.avatar@gmail.com', 'phone' => null,
        'job_title' => 'QA', 'roles' => ['developer'],
        'password' => 'new-password', 'password_confirmation' => 'new-password',
        'avatar' => UploadedFile::fake()->image('photo.png'),
    ])->assertSessionHasNoErrors();

    expect($user->refresh()->rate)->toBe(4567)
        ->and($user->avatar)->toStartWith("/storage/avatars/{$user->id}.png?v=")
        ->and(Hash::check('new-password', $user->password))->toBeTrue();
    Storage::assertExists("public/avatars/{$user->id}.png");
});

it('addresses the welcome email to the new user and links to their login', function () {
    $user = new User(['name' => 'Grace Hopper', 'email' => 'grace@example.test']);
    $notification = new UserCreatedNotification('initial-password');
    $mail = $notification->toMail($user);

    expect($notification->via($user))->toBe(['mail'])
        ->and($mail->greeting)->toContain('Grace')
        ->and($mail->actionUrl)->toBe(route('auth.login.form', ['email' => $user->email]))
        ->and($mail->actionUrl)->not->toContain('initial-password');
});
