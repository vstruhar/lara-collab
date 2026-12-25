<?php

use App\Models\ClientCompany;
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
    $this->company = ClientCompany::create(['name' => 'Acme Corp']);
});

it('lists client users and opens the forms', function () {
    $this->get(route('clients.users.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('Clients/Users/Index'));

    $this->get(route('clients.users.create'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('Clients/Users/Form'));
});

it('counts matching clients across statuses and filters by company membership', function () {
    $member = User::factory()->create(['name' => 'Ada North']);
    $archived = User::factory()->create(['name' => 'Ada South']);
    $independent = User::factory()->create(['name' => 'Ada West']);
    $other = User::factory()->create(['name' => 'John Smith', 'email' => 'john@example.test', 'job_title' => null]);
    foreach ([$member, $archived, $independent, $other] as $client) {
        $client->assignRole('client');
    }
    $this->company->clients()->attach([$member->id, $archived->id, $other->id, $this->admin->id]);
    $archived->archive();
    ClientCompany::create(['name' => 'Unrelated']);

    $filters = ['search' => 'Ada', 'company' => $this->company->id];
    $this->get(route('clients.users.index', $filters))
        ->assertInertia(fn (Assert $page) => $page
            ->where('counts.active', 1)
            ->where('counts.archived', 1)
            ->has('companies', 1)
            ->where('companies.0.value', (string) $this->company->id)
            ->where('items.data.0.id', $member->id)
            ->where('items.data.0.companies.0.name', $this->company->name));

    $this->get(route('clients.users.index', $filters + ['archived' => 1]))
        ->assertInertia(fn (Assert $page) => $page
            ->where('items.meta.total', 1)
            ->where('items.data.0.id', $archived->id));

    $this->get(route('clients.users.index', ['company' => 'none']))
        ->assertInertia(fn (Assert $page) => $page
            ->where('items.meta.total', 1)
            ->where('items.data.0.id', $independent->id));
});

it('keeps directory totals and sorting consistent on the last available page', function () {
    foreach (range(1, 13) as $number) {
        User::factory()->create(['email' => sprintf('client%02d@example.test', $number)])->assignRole('client');
    }

    $this->get(route('clients.users.index', ['sort' => ['email' => 'desc'], 'page' => 3]))
        ->assertInertia(fn (Assert $page) => $page
            ->where('counts.active', 13)
            ->where('counts.archived', 0)
            ->where('items.meta.current_page', 2)
            ->where('items.meta.total', 13)
            ->has('items.data', 1)
            ->where('items.data.0.email', 'client01@example.test'));
});

it('creates a client user with an avatar', function () {
    Notification::fake();
    Storage::fake();

    $this->post(route('clients.users.store'), [
        'name' => 'Ada Client',
        'phone' => '555-0100',
        'email' => 'ada.client@gmail.com',
        'password' => 'password',
        'password_confirmation' => 'password',
        'avatar' => UploadedFile::fake()->image('avatar.jpg'),
        'companies' => [$this->company->id],
    ])->assertRedirect(route('clients.users.index'))
        ->assertSessionHas('flash.title', 'Client created');

    $client = User::where('email', 'ada.client@gmail.com')->first();

    expect($client)->not->toBeNull()
        ->and($client->hasRole('client'))->toBeTrue()
        ->and($client->clientCompanies()->pluck('client_companies.id')->all())->toBe([$this->company->id])
        ->and($client->avatar)->toBe("/storage/avatars/{$client->id}.jpg");

    Notification::assertSentTo($client, UserCreatedNotification::class);
    Storage::assertExists("public/avatars/{$client->id}.jpg");
});

it('updates a client user', function () {
    Notification::fake();
    Storage::fake();

    $this->post(route('clients.users.store'), [
        'name' => 'Ada Client',
        'phone' => '555-0100',
        'email' => 'ada.client@gmail.com',
        'password' => 'password',
        'password_confirmation' => 'password',
        'avatar' => UploadedFile::fake()->image('avatar.jpg'),
        'companies' => [$this->company->id],
    ]);

    $client = User::where('email', 'ada.client@gmail.com')->first();

    $this->get(route('clients.users.edit', $client))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('Clients/Users/Form'));

    $this->put(route('clients.users.update', $client), [
        'name' => 'Ada Updated',
        'phone' => '555-0199',
        'email' => 'ada.client@gmail.com',
        'avatar' => '',
        'companies' => [$this->company->id],
    ])->assertRedirect(route('clients.users.index'))
        ->assertSessionHas('flash.title', 'Client updated');

    expect($client->fresh()->name)->toBe('Ada Updated')
        ->and($client->fresh()->phone)->toBe('555-0199');
});

it('saves client edits when the unchanged email has no mail domain', function () {
    $client = User::factory()->create(['email' => 'ada@example.test', 'avatar' => '/storage/avatars/ada.jpg']);
    $client->assignRole('client');

    $this->put(route('clients.users.update', $client), [
        'name' => 'Ada Updated',
        'phone' => null,
        'email' => $client->email,
        'avatar' => null,
        'companies' => [$this->company->id],
    ])->assertSessionHasNoErrors();

    expect($client->fresh()->name)->toBe('Ada Updated');
});

it('rejects a client email without a mail domain on creation and change', function () {
    $data = [
        'name' => 'Ada Client',
        'phone' => null,
        'email' => 'new@example.test',
        'avatar' => null,
        'companies' => [$this->company->id],
    ];

    $this->post(route('clients.users.store'), $data + [
        'password' => 'password',
        'password_confirmation' => 'password',
    ])->assertOnlyInvalid('email');

    $client = User::factory()->create(['email' => 'ada@example.test']);
    $client->assignRole('client');
    $this->put(route('clients.users.update', $client), $data)->assertOnlyInvalid('email');
});

it('archives and restores a client user', function () {
    $client = User::factory()->create();
    $client->assignRole('client');

    $this->from(route('clients.users.index'))
        ->delete(route('clients.users.destroy', $client))
        ->assertRedirect()
        ->assertSessionHas('flash.title', 'Client archived');

    expect(User::withArchived()->find($client->id)->archived_at)->not->toBeNull();

    $this->from(route('clients.users.index'))
        ->post(route('clients.users.restore', $client->id))
        ->assertRedirect(route('clients.users.index'))
        ->assertSessionHas('flash.title', 'Client restored');

    expect(User::find($client->id))->not->toBeNull();
});

it('restricts client account actions to client-only users', function (bool $alsoClient) {
    $editor = User::factory()->create();
    $editor->givePermissionTo('edit client user', 'archive client user', 'restore client user');

    if ($alsoClient) {
        $this->admin->assignRole('client');
    }
    $this->actingAs($editor);

    $this->get(route('clients.users.edit', $this->admin))->assertNotFound();
    $this->putJson(route('clients.users.update', $this->admin))->assertNotFound();
    $this->putJson(route('clients.users.update', $this->admin), [
        'name' => $this->admin->name, 'email' => $this->admin->email, 'phone' => null,
        'password' => 'new-password', 'password_confirmation' => 'new-password',
        'avatar' => null, 'companies' => [$this->company->id],
    ])->assertNotFound();

    expect($this->admin->fresh()->password)->toBe($this->admin->password)
        ->and($this->admin->clientCompanies()->exists())->toBeFalse();

    $this->delete(route('clients.users.destroy', $this->admin))->assertNotFound();
    expect($this->admin->fresh()->archived_at)->toBeNull();

    $this->admin->archive();
    $this->post(route('clients.users.restore', $this->admin))->assertNotFound();
    expect($this->admin->fresh()->archived_at)->not->toBeNull();
})->with(['admin' => false, 'admin and client' => true]);

it('offers the company form with the new client selected without leaving the list', function () {
    Notification::fake();
    Storage::fake();
    $url = route('clients.users.index');

    $response = $this->from($url)->withHeader('X-Modal-Form', 'true')
        ->post(route('clients.users.store'), [
            'name' => 'Ada Client',
            'phone' => '555-0100',
            'email' => 'ada.client@gmail.com',
            'password' => 'password',
            'password_confirmation' => 'password',
            'avatar' => UploadedFile::fake()->image('avatar.jpg'),
        ])->assertRedirect($url);

    $client = User::where('email', 'ada.client@gmail.com')->firstOrFail();
    $response->assertInertiaFlash('newClientId', $client->id);

    $this->get(route('clients.companies.create', ['client_id' => $client->id]))
        ->assertInertia(fn (Assert $page) => $page->where('clientId', (string) $client->id));
});

it('offers company creation for a standalone client created outside a modal', function () {
    Notification::fake();
    Storage::fake();
    $response = $this->post(route('clients.users.store'), [
        'name' => 'Ada Client', 'phone' => null, 'email' => 'ada.client@gmail.com',
        'password' => 'password', 'password_confirmation' => 'password',
        'avatar' => UploadedFile::fake()->image('avatar.jpg'),
    ])->assertSessionHasNoErrors();
    $client = User::where('email', 'ada.client@gmail.com')->sole();
    $response->assertRedirect(route('clients.companies.create', ['client_id' => $client->id]));
});

it('updates a client password and avatar while replacing company membership', function () {
    Storage::fake();
    $client = User::factory()->create()->assignRole('client');
    $client->clientCompanies()->attach($this->company);
    $new = ClientCompany::create(['name' => 'New company']);

    $this->put(route('clients.users.update', $client), [
        'name' => $client->name, 'email' => $client->email, 'phone' => null,
        'password' => 'new-password', 'password_confirmation' => 'new-password',
        'avatar' => UploadedFile::fake()->image('avatar.png'), 'companies' => [$new->id],
    ])->assertSessionHasNoErrors();

    expect($client->refresh()->clientCompanies->modelKeys())->toBe([$new->id])
        ->and(Hash::check('new-password', $client->password))->toBeTrue();
    Storage::assertExists("public/avatars/{$client->id}.png");
});

it('prevents client administrators from archiving their own account', function () {
    $client = User::factory()->create()->assignRole('client')->givePermissionTo('archive client user');
    $this->actingAs($client)->delete(route('clients.users.destroy', $client))
        ->assertRedirect(route('clients.users.index'))->assertSessionHas('flash.type', 'warning');
    expect(User::findOrFail($client->id)->archived_at)->toBeNull();
});
