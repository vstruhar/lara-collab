<?php

use Illuminate\Support\Facades\Route;
use Inertia\Inertia;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->withoutVite();
    config(['app.debug' => false]);
});

it('renders a missing URL without the web middleware', function () {
    $this->get('/missing-page')
        ->assertNotFound()
        ->assertInertia(fn (Assert $page) => $page->component('Error')
            ->where('status', 404)->where('canRetry', false));
});

it('renders Inertia errors without resolving shared queries or exposing exceptions', function (int $status, bool $retry) {
    Inertia::share('shared', fn () => throw new RuntimeException('Database unavailable'));
    Route::get('/failure', fn () => abort($status, 'Private details'));

    $this->get('/failure', ['X-Inertia' => 'true'])
        ->assertStatus($status)
        ->assertHeader('X-Inertia', 'true')
        ->assertJsonPath('component', 'Error')
        ->assertJsonPath('props.status', $status)
        ->assertJsonPath('props.canRetry', $retry)
        ->assertDontSee('Private details');
})->with([[401, false], [403, false], [404, false], [419, true], [429, true], [500, true], [503, true]]);

it('keeps the retry delay without offering to repeat a submission', function () {
    Route::post('/failure', fn () => abort(503, '', ['Retry-After' => '60']));

    $this->post('/failure')
        ->assertServiceUnavailable()
        ->assertHeader('Retry-After', '60')
        ->assertInertia(fn (Assert $page) => $page->component('Error')->where('canRetry', false));
});

it('returns to the form with feedback on denied or expired submissions', function (int $status) {
    Route::post('/failure', fn () => abort($status));

    $this->from('/form')->post('/failure')
        ->assertRedirect('/form')
        ->assertSessionHas('flash.type', 'error');
})->with([403, 419]);
