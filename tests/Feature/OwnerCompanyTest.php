<?php

use App\Models\OwnerCompany;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

uses(RefreshDatabase::class);

beforeEach(function () {
    resetPermissionServiceCache();
    seedAccessControl();
    $this->company = createOwnerCompany();
    $this->admin = createAdmin();
    $this->actingAs($this->admin);
});

it('keeps the current tax rate if omitted and rejects invalid tax values', function () {
    $this->company->update(['tax' => 825]);
    $this->put(route('settings.company.update'), ['name' => 'Northwind'])->assertRedirect();
    expect($this->company->fresh()->tax)->toBe(825);
    foreach (['abc', '-1', '500'] as $tax) {
        $this->putJson(route('settings.company.update'), ['name' => 'Northwind', 'tax' => $tax])
            ->assertUnprocessable()->assertJsonValidationErrors('tax');
    }
});

it('shows and updates the owner company', function () {
    $this->get(route('settings.company.edit'))
        ->assertOk()
        ->assertSee('Agency')
        ->assertInertia(fn (Assert $page) => $page->component('Settings/Company/Edit'));

    $this->from(route('settings.company.edit'))
        ->put(route('settings.company.update'), [
            'name' => 'Northwind',
            'tax' => '8.25',
        ])->assertRedirect(route('settings.company.edit'))
        ->assertSessionHas('flash.title', 'Company updated');

    $company = OwnerCompany::first();

    expect($company->name)->toBe('Northwind')
        ->and($company->tax)->toBe(825);
});

it('requires a wide logo and keeps the previous file when replacement validation fails', function () {
    Storage::fake();
    $url = route('settings.company.update');
    $logo = UploadedFile::fake()->image('logo.png', 150, 40);
    $this->put($url, ['name' => 'Agency', 'logo' => $logo])->assertSessionHasNoErrors();
    expect($this->company->fresh()->logo)->toBe('/storage/company/logo.png');

    $square = UploadedFile::fake()->image('square.png', 100, 100);
    $this->putJson($url, ['name' => 'Changed', 'logo' => $square])->assertJsonValidationErrors('logo');
    expect($this->company->fresh()->name)->toBe('Agency')
        ->and(Storage::get('public/company/logo.png'))->toBe($logo->get());
});
