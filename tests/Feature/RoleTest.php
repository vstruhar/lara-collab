<?php

use App\Models\Role;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Permission\Models\Permission;

uses(RefreshDatabase::class);

beforeEach(function () {
    resetPermissionServiceCache();
    seedAccessControl();
    createOwnerCompany();
    $this->admin = createAdmin();
    $this->actingAs($this->admin);
    $this->permission = Permission::query()->value('name');
});

it('lists roles and opens the forms', function () {
    $this->get(route('settings.roles.index'))
        ->assertOk()
        ->assertSee('admin')
        ->assertInertia(fn (Assert $page) => $page->component('Settings/Roles/Index'));

    $this->get(route('settings.roles.create'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('Settings/Roles/Form'));
});

it('creates and updates a role', function () {
    $this->post(route('settings.roles.store'), [
        'name' => 'contractor',
        'permissions' => [$this->permission],
    ])->assertRedirect(route('settings.roles.index'))
        ->assertSessionHas('flash.title', 'Role created');

    $role = Role::where('name', 'contractor')->first();

    expect($role)->not->toBeNull()
        ->and($role->hasPermissionTo($this->permission))->toBeTrue();

    $this->get(route('settings.roles.edit', $role))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('Settings/Roles/Form'));

    $this->put(route('settings.roles.update', $role), [
        'name' => 'freelancer',
        'permissions' => [$this->permission],
    ])->assertRedirect(route('settings.roles.index'))
        ->assertSessionHas('flash.title', 'Role updated');

    expect($role->fresh()->name)->toBe('freelancer');
});

it('archives and restores an unused role', function () {
    $role = Role::create(['name' => 'contractor', 'guard_name' => 'web']);

    $this->from(route('settings.roles.index'))
        ->delete(route('settings.roles.destroy', $role))
        ->assertRedirect(route('settings.roles.index'))
        ->assertSessionHas('flash.title', 'Role archived');

    expect(Role::withArchived()->find($role->id)->archived_at)->not->toBeNull();

    $this->from(route('settings.roles.index'))
        ->post(route('settings.roles.restore', $role->id))
        ->assertRedirect(route('settings.roles.index'))
        ->assertSessionHas('flash.title', 'Role restored');

    expect(Role::find($role->id))->not->toBeNull();
});

it('protects the administrator role even from administrators', function () {
    $role = Role::where('name', 'admin')->firstOrFail();
    $this->get(route('settings.roles.edit', $role))
        ->assertForbidden()
        ->assertInertia(fn (Assert $page) => $page->component('Error')->where('status', 403));
    $this->putJson(route('settings.roles.update', $role), [
        'name' => 'renamed', 'permissions' => [$this->permission],
    ])->assertForbidden();
    $this->deleteJson(route('settings.roles.destroy', $role))->assertForbidden();

    expect(Role::findOrFail($role->id)->name)->toBe('admin');
});

it('keeps assigned roles active when an administrator tries to archive them', function () {
    $role = Role::where('name', 'developer')->firstOrFail();
    $this->admin->assignRole($role);
    $this->delete(route('settings.roles.destroy', $role))
        ->assertRedirect(route('settings.roles.index'))
        ->assertSessionHas('flash.type', 'warning');

    expect(Role::findOrFail($role->id)->archived_at)->toBeNull()
        ->and($this->admin->fresh()->hasRole('developer'))->toBeTrue();
});
