<?php

use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Password;
use Inertia\Testing\AssertableInertia as Assert;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\User;

uses(RefreshDatabase::class);

beforeEach(function () {
    resetPermissionServiceCache();
    seedAccessControl();
    createOwnerCompany();
    $this->admin = createAdmin();
});

it('shows the login form', function () {
    $this->get(route('auth.login.form'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('Auth/Login'));
});

it('logs in and logs out', function () {
    $this->post(route('auth.login.attempt'), [
        'email' => $this->admin->email,
        'password' => 'password',
    ])->assertRedirect('/dashboard');

    $this->assertAuthenticatedAs($this->admin);

    $this->delete(route('logout'))
        ->assertRedirect(route('auth.login.form'));

    $this->assertGuest();
});

it('sends a password reset link', function () {
    Notification::fake();

    $this->get(route('auth.forgotPassword.form'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('Auth/ForgotPassword'));

    $this->post(route('auth.forgotPassword.sendLink'), [
        'email' => $this->admin->email,
    ])->assertRedirect()
        ->assertSessionHas('status', 'Email with reset link was sent');

    Notification::assertSentTo($this->admin, ResetPassword::class);
});

it('resets a password with a valid token', function () {
    $token = Password::createToken($this->admin);

    $this->get(route('auth.newPassword.form', ['token' => $token, 'email' => $this->admin->email]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Auth/ResetPassword')
            ->where('email', $this->admin->email)
            ->where('token', $token));

    $this->post(route('auth.newPassword.save'), [
        'token' => $token,
        'email' => $this->admin->email,
        'password' => 'new-password',
        'password_confirmation' => 'new-password',
    ])->assertRedirect(route('auth.login.form'))
        ->assertSessionHas('notify', 'password-reset');

    expect(Hash::check('new-password', $this->admin->fresh()->password))->toBeTrue();
});

it('redirects to google and logs in a matching user', function () {
    $provider = Mockery::mock('Laravel\Socialite\Contracts\Provider');
    $provider->shouldReceive('redirect')
        ->once()
        ->andReturn(redirect('https://accounts.google.com'));

    Socialite::shouldReceive('driver')->once()->with('google')->andReturn($provider);

    $this->get(route('auth.login.social.google'))
        ->assertRedirect('https://accounts.google.com');

    $socialUser = new User;
    $socialUser->id = 'google-1';
    $socialUser->email = $this->admin->email;

    $provider = Mockery::mock('Laravel\Socialite\Contracts\Provider');
    $provider->shouldReceive('user')->once()->andReturn($socialUser);

    Socialite::shouldReceive('driver')->once()->with('google')->andReturn($provider);

    $this->get('/callback/google')
        ->assertRedirect(route('dashboard'));

    $this->assertAuthenticatedAs($this->admin);
    expect($this->admin->fresh()->google_id)->toBe('google-1');
});

it('blocks even a correct password after five failures until the cooldown expires', function () {
    $url = route('auth.login.attempt');
    $credentials = ['email' => $this->admin->email, 'password' => 'password'];

    for ($attempt = 0; $attempt < 5; $attempt++) {
        $this->postJson($url, ['password' => 'wrong'] + $credentials)
            ->assertJsonValidationErrors(['email' => 'These credentials do not match our records.']);
    }

    $this->postJson($url, $credentials)
        ->assertJsonValidationErrors(['email' => 'Too many login attempts. Please try again later.']);
    $this->assertGuest();

    $this->travel(61)->seconds();
    $this->post($url, $credentials)->assertRedirect('/dashboard');
    $this->assertAuthenticatedAs($this->admin);
});

it('denies login to an archived account', function () {
    $this->admin->archive();
    $this->postJson(route('auth.login.attempt'), [
        'email' => $this->admin->email, 'password' => 'password',
    ])->assertJsonValidationErrors('email');
    $this->assertGuest();
});

it('does not send reset links for missing users or repeat requests during cooldown', function () {
    Notification::fake();
    $url = route('auth.forgotPassword.sendLink');

    $this->postJson($url, ['email' => 'missing@example.test'])->assertJsonValidationErrors('email');
    Notification::assertNothingSent();
    $this->post($url, ['email' => $this->admin->email])->assertSessionHas('status');
    $this->postJson($url, ['email' => $this->admin->email])
        ->assertJsonValidationErrors(['email' => 'Please wait before retrying.']);
    Notification::assertSentToTimes($this->admin, ResetPassword::class, 1);
});

it('requires a matching confirmation and consumes a reset token exactly once', function () {
    $url = route('auth.newPassword.save');
    $data = [
        'email' => $this->admin->email,
        'token' => Password::createToken($this->admin),
        'password' => 'first-change',
        'password_confirmation' => 'first-change',
    ];

    $this->postJson($url, ['password_confirmation' => 'different'] + $data)
        ->assertJsonValidationErrors('password');
    $this->post($url, $data)->assertRedirect(route('auth.login.form'));
    $this->postJson($url, ['password' => 'second-change', 'password_confirmation' => 'second-change'] + $data)
        ->assertJsonValidationErrors(['email' => 'This password reset token is invalid.']);

    expect(Hash::check('first-change', $this->admin->fresh()->password))->toBeTrue();
});

it('recognizes a linked Google account even after an email change', function () {
    $this->admin->update(['google_id' => 'linked']);
    Socialite::shouldReceive('driver->user')->once()->andReturn((object) [
        'id' => 'linked', 'email' => 'changed@example.test',
    ]);

    $this->get('/callback/google')->assertRedirect(route('dashboard'));
    $this->assertAuthenticatedAs($this->admin);
});

it('returns unknown Google users to login without creating an account', function () {
    Socialite::shouldReceive('driver->user')->once()->andReturn((object) [
        'id' => 'unlinked', 'email' => 'missing@example.test',
    ]);

    $this->get('/callback/google')->assertRedirect(route('auth.login.form'))
        ->assertSessionHas('notify', 'social-login-user-not-found');
    $this->assertGuest();
    $this->assertDatabaseMissing('users', ['email' => 'missing@example.test']);
});

it('returns to login when Google sign-in fails', function () {
    Socialite::shouldReceive('driver->user')->once()->andThrow(new RuntimeException('Provider unavailable'));

    $this->get('/callback/google')->assertRedirect(route('auth.login.form'))
        ->assertSessionHas('notify', 'social-login-failed');
    $this->assertGuest();
});

it('redirects authenticated users away from guest forms', function () {
    $this->actingAs($this->admin);
    $this->get(route('auth.login.form'))->assertRedirect('/dashboard');
    $this->get(route('auth.forgotPassword.form'))->assertRedirect('/dashboard');
});

it('sends a usable reset URL that expires without changing the password', function () {
    Notification::fake();
    $this->post(route('auth.forgotPassword.sendLink'), ['email' => $this->admin->email])->assertSessionHas('status');
    $notice = Notification::sent($this->admin, ResetPassword::class)->sole();
    $this->get($notice->toMail($this->admin)->actionUrl)
        ->assertInertia(fn (Assert $page) => $page->component('Auth/ResetPassword')->where('token', $notice->token));

    $this->travel(61)->minutes();
    $this->postJson(route('auth.newPassword.save'), [
        'token' => $notice->token, 'email' => $this->admin->email,
        'password' => 'expired-test', 'password_confirmation' => 'expired-test',
    ])->assertJsonValidationErrors('email');
    expect($this->admin->fresh()->password)->toBe($this->admin->password);
});

it('validates login fields without starting a session during precognition', function () {
    $headers = ['Precognition' => 'true', 'Precognition-Validate-Only' => 'email'];
    $this->postJson(route('auth.login.attempt'), ['email' => 'invalid'], $headers)
        ->assertUnprocessable()->assertJsonValidationErrors('email')->assertJsonMissingValidationErrors('password');
    $this->postJson(route('auth.login.attempt'), [
        'email' => $this->admin->email, 'password' => 'password',
    ], $headers)->assertNoContent()->assertHeader('Precognition-Success', 'true');
    $this->assertGuest();
});

it('rejects a reset for an email without an account', function () {
    $this->postJson(route('auth.newPassword.save'), [
        'token' => 'not-a-token', 'email' => 'missing@example.test',
        'password' => 'new-password', 'password_confirmation' => 'new-password',
    ])->assertJsonValidationErrors('email');
    $this->assertGuest();
});
