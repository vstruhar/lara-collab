<?php

use App\Models\Note;
use App\Services\NoteEncryption;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;

uses(RefreshDatabase::class);

beforeEach(function () {
    resetPermissionServiceCache();
    seedAccessControl();
    createOwnerCompany();
    $this->admin = createAdmin();
    $this->actingAs($this->admin);

    ['project' => $this->project] = createProjectWithTask();
});

it('lists, creates, updates, and deletes a note', function () {
    $this->post(route('projects.notes.store', $this->project), [
        'title' => 'Kickoff',
        'content' => 'Bring the brief',
    ])->assertRedirect(route('projects.notes', $this->project));

    $note = Note::where('title', 'Kickoff')->first();

    expect($note)->not->toBeNull()
        ->and($note->content)->toBe('Bring the brief');

    $this->get(route('projects.notes', $this->project))
        ->assertOk()
        ->assertSee('Kickoff')
        ->assertInertia(fn (Assert $page) => $page->component('Projects/Notes/Index'));

    $this->put(route('projects.notes.update', [$this->project, $note]), [
        'title' => 'Kickoff notes',
        'content' => 'Bring the revised brief',
    ])->assertRedirect(route('projects.notes', $this->project))
        ->assertSessionHas('flash.title', 'Note saved');

    expect($note->fresh()->title)->toBe('Kickoff notes');

    $this->delete(route('projects.notes.destroy', [$this->project, $note]))
        ->assertRedirect(route('projects.notes', $this->project))
        ->assertSessionHas('flash.title', 'Note deleted');

    expect(Note::find($note->id))->toBeNull();
});

it('strips unsafe html from notes and still encrypts locked content', function () {
    $this->post(route('projects.notes.store', $this->project), [
        'title' => 'Visible',
        'content' => '<p>Visible</p><script>alert(1)</script>',
    ])->assertRedirect(route('projects.notes', $this->project));

    $note = Note::where('title', 'Visible')->first();

    expect($note->content)->toBe('<p>Visible</p>')
        ->and($note->content)->not->toContain('<script')
        ->and($note->content)->not->toContain('alert');

    $legacy = $this->project->notes()->create([
        'title' => 'Legacy',
        'content' => '<img src=x onerror="alert(1)"><p>Kept</p>',
    ]);

    $this->get(route('projects.notes', $this->project))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('notes', function ($notes) use ($legacy) {
                $note = collect($notes)->firstWhere('id', $legacy->id);

                return is_array($note)
                    && str_contains($note['content'], 'Kept')
                    && ! str_contains($note['content'], 'onerror')
                    && ! str_contains($note['content'], '<img');
            }));

    expect($legacy->fresh()->getRawOriginal('content'))->toContain('onerror');

    $this->post(route('projects.notes.lock', [$this->project, $note]), [
        'passcode' => '1234',
        'content' => '<p>Secret</p><script>alert(1)</script>',
    ])->assertRedirect(route('projects.notes', $this->project));

    $note->refresh();

    expect($note->is_locked)->toBeTrue()
        ->and($note->content)->not->toContain('Secret')
        ->and($note->content)->not->toContain('<script')
        ->and($note->content)->not->toBe('<p>Secret</p>');

    $unlocked = $this->postJson(route('projects.notes.unlock', [$this->project, $note]), [
        'passcode' => '1234',
    ])->assertOk()->json('content');

    expect($unlocked)->toBe('<p>Secret</p>')
        ->and($unlocked)->not->toContain('<script')
        ->and($unlocked)->not->toContain('alert');
});

it('locks a note and unlocks it with the passcode', function () {
    $note = $this->project->notes()->create([
        'title' => 'Pricing',
        'content' => 'Draft',
    ]);

    $this->post(route('projects.notes.lock', [$this->project, $note]), [
        'passcode' => '1234',
        'content' => 'Secret notes',
    ])->assertRedirect(route('projects.notes', $this->project))
        ->assertSessionHas('flash.title', 'Note locked');

    $note->refresh();

    expect($note->is_locked)->toBeTrue()
        ->and($note->content)->not->toBe('Secret notes');

    $this->postJson(route('projects.notes.unlock', [$this->project, $note]), [
        'passcode' => '1234',
    ])->assertOk()
        ->assertJsonPath('content', 'Secret notes');
});

it('keeps the decrypted note when the lock is removed without new content', function () {
    $note = $this->project->notes()->create([
        'title' => 'Pricing',
        'content' => 'Draft',
    ]);

    $this->post(route('projects.notes.lock', [$this->project, $note]), [
        'passcode' => '1234',
        'content' => 'Secret notes',
    ])->assertRedirect();

    $this->post(route('projects.notes.remove-lock', [$this->project, $note]), [
        'passcode' => '1234',
    ])->assertRedirect(route('projects.notes', $this->project))
        ->assertSessionHas('flash.title', 'Lock removed');

    $note->refresh();

    expect($note->is_locked)->toBeFalse()
        ->and($note->passcode_salt)->toBeNull()
        ->and($note->content)->toBe('Secret notes');
});

it('stores sanitized empty content when removing a lock with only unsafe html', function () {
    $note = $this->project->notes()->create([
        'title' => 'Pricing',
        'content' => 'Draft',
    ]);

    $this->post(route('projects.notes.lock', [$this->project, $note]), [
        'passcode' => '1234',
        'content' => 'Secret notes',
    ])->assertRedirect();

    $this->post(route('projects.notes.remove-lock', [$this->project, $note]), [
        'passcode' => '1234',
        'content' => '<script>alert(1)</script><img src=x onerror="alert(1)">',
    ])->assertRedirect(route('projects.notes', $this->project))
        ->assertSessionHas('flash.title', 'Lock removed');

    $note->refresh();

    expect($note->is_locked)->toBeFalse()
        ->and($note->content)->toBe('')
        ->and($note->content)->not->toBe('Secret notes');
});

it('updates a locked note and then removes the lock', function () {
    $note = $this->project->notes()->create([
        'title' => 'Pricing',
        'content' => 'Draft',
    ]);

    $this->post(route('projects.notes.lock', [$this->project, $note]), [
        'passcode' => '1234',
        'content' => 'Secret notes',
    ]);

    $this->put(route('projects.notes.update', [$this->project, $note]), [
        'title' => 'Pricing revised',
        'content' => 'Updated secret',
        'passcode' => '1234',
    ])->assertRedirect(route('projects.notes', $this->project))
        ->assertSessionHas('flash.title', 'Note saved');

    $this->postJson(route('projects.notes.unlock', [$this->project, $note->fresh()]), [
        'passcode' => '1234',
    ])->assertOk()
        ->assertJsonPath('content', 'Updated secret');

    $this->post(route('projects.notes.remove-lock', [$this->project, $note]), [
        'passcode' => '1234',
        'content' => 'Now public',
    ])->assertRedirect(route('projects.notes', $this->project))
        ->assertSessionHas('flash.title', 'Lock removed');

    $note->refresh();

    expect($note->is_locked)->toBeFalse()
        ->and($note->passcode_salt)->toBeNull()
        ->and($note->content)->toBe('Now public');
});

it('shares the note passcode limit across lock removal, unlocking and editing', function () {
    $this->freezeTime();
    $note = $this->project->notes()->create(['title' => 'Pricing', 'content' => 'Draft']);
    $params = [$this->project, $note];
    $this->post(route('projects.notes.lock', $params), [
        'passcode' => '1234',
        'content' => 'Secret notes',
    ])->assertRedirect();

    $remove = route('projects.notes.remove-lock', $params);
    for ($attempt = 0; $attempt < 10; $attempt++) {
        $this->post($remove, ['passcode' => '0000'])
            ->assertRedirect()
            ->assertSessionHas('flash.title', 'Incorrect passcode');
    }

    $this->post($remove, ['passcode' => '1234'])->assertTooManyRequests();
    $this->postJson(route('projects.notes.unlock', $params), ['passcode' => '1234'])->assertTooManyRequests();
    $this->put(route('projects.notes.update', $params), [
        'title' => 'Changed',
        'passcode' => '1234',
    ])->assertTooManyRequests();
    expect($note->refresh()->is_locked)->toBeTrue();

    $plain = $this->project->notes()->create(['title' => 'Public', 'content' => 'Draft']);
    $this->put(route('projects.notes.update', [$this->project, $plain]), ['title' => 'Edited'])
        ->assertSessionHas('flash.title', 'Note saved');

    $this->travel(61)->seconds();
    $this->post($remove, ['passcode' => '1234'])->assertSessionHas('flash.title', 'Lock removed');
});

it('redacts locked notes and preserves their original data after rejected edits or a second lock', function () {
    $note = $this->project->notes()->create(['title' => 'Private', 'content' => 'Original']);
    $params = [$this->project, $note];
    $lock = route('projects.notes.lock', $params);
    $this->post($lock, ['passcode' => '1234', 'content' => 'Confidential'])->assertSessionHasNoErrors();
    $original = $note->refresh()->only('title', 'content', 'passcode_salt', 'is_locked');

    $this->get(route('projects.notes', $this->project))->assertInertia(fn (Assert $page) => $page
        ->where('notes.0.is_locked', true)
        ->where('notes.0.content', null)
        ->missing('notes.0.passcode_salt'));

    $changes = ['title' => 'Replacement', 'content' => 'Changed'];
    $this->putJson(route('projects.notes.update', $params), $changes)->assertJsonValidationErrors('passcode');
    $changes['passcode'] = '9999';
    $this->post($lock, $changes)->assertSessionHas('flash.title', 'Note is already locked');
    $this->put(route('projects.notes.update', $params), $changes)->assertSessionHas('flash.title', 'Incorrect passcode');
    $this->post(route('projects.notes.remove-lock', $params), $changes)->assertSessionHas('flash.title', 'Incorrect passcode');

    expect($note->refresh()->only(array_keys($original)))->toBe($original);
});

it('binds note reads and writes to the project in the URL', function () {
    $note = $this->project->notes()->create(['title' => 'Local']);
    $params = [createProjectWithTask()['project'], $note];
    $this->putJson(route('projects.notes.update', $params), ['title' => 'Changed'])->assertNotFound();
    $this->postJson(route('projects.notes.unlock', $params), ['passcode' => '1234'])->assertNotFound();
    $this->deleteJson(route('projects.notes.destroy', $params))->assertNotFound();
    expect($note->fresh()->title)->toBe('Local');
});

it('fails closed on blank or unreadable encrypted note data', function () {
    expect(NoteEncryption::isValidPasscode('1234', '', 'unknown'))->toBeFalse()
        ->and(NoteEncryption::isValidPasscode('1234', 'salt', null))->toBeFalse()
        ->and(NoteEncryption::isValidPasscode('1234', 'salt', 'malformed'))->toBeFalse();
});

it('rejects stale unlock and remove-lock requests when the note is already unlocked', function () {
    $note = $this->project->notes()->create(['title' => 'Draft', 'content' => 'Plain text']);
    $params = [$this->project, $note];
    $this->postJson(route('projects.notes.unlock', $params), ['passcode' => '1234'])
        ->assertUnprocessable()->assertJsonMissingPath('content');
    $this->post(route('projects.notes.remove-lock', $params), ['passcode' => '1234'])
        ->assertSessionHas('flash.type', 'error');
    expect($note->fresh()->content)->toBe('Plain text');
});
