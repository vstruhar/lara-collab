<?php

namespace App\Http\Controllers\Client;

use App\Actions\ClientCompany\CreateClientCompany;
use App\Actions\ClientCompany\UpdateClientCompany;
use App\Http\Controllers\Controller;
use App\Http\Requests\ClientCompany\StoreClientCompanyRequest;
use App\Http\Requests\ClientCompany\UpdateClientCompanyRequest;
use App\Http\Resources\ClientCompany\ClientCompanyResource;
use App\Models\ClientCompany;
use App\Models\Country;
use App\Models\Currency;
use App\Models\User;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ClientCompanyController extends Controller
{
    public function __construct()
    {
        $this->authorizeResource(ClientCompany::class, 'company');
    }

    public function index(Request $request): Response
    {
        $companies = ClientCompany::searchByQueryString()->sortByQueryString()->with(['clients:id,name', 'currency']);
        if ($request->query('client') === 'none') {
            $companies->doesntHave('clients');
        } elseif ($request->filled('client')) {
            $companies->whereHas('clients', fn ($query) => $query->whereKey($request->integer('client')));
        }

        return Inertia::render('Clients/Companies/Index', [
            ...$this->directory($request, $companies, ClientCompanyResource::class),
            'clients' => User::role('client')
                ->whereHas('clientCompanies', fn ($query) => $query->withArchived())
                ->orderBy('name')
                ->get(['id', 'name'])
                ->map(fn ($client) => ['value' => (string) $client->id, 'label' => $client->name]),
        ]);
    }

    public function create()
    {
        return Inertia::render('Clients/Companies/Form', [
            'clientId' => request()->query('client_id'),
            'dropdowns' => [
                'clients' => User::clientDropdownValues(),
                'countries' => Country::dropdownValues(),
                'currencies' => Currency::dropdownValues(),
            ],
        ]);
    }

    public function store(StoreClientCompanyRequest $request)
    {
        (new CreateClientCompany)->create($request->validated());

        return $this->afterForm('clients.companies.index')->success('Company created', 'A new company was successfully created.');
    }

    public function edit(ClientCompany $company)
    {
        return Inertia::render('Clients/Companies/Form', [
            'item' => new ClientCompanyResource($company),
            'dropdowns' => [
                'clients' => User::clientDropdownValues(),
                'countries' => Country::dropdownValues(),
                'currencies' => Currency::dropdownValues(),
            ],
        ]);
    }

    public function update(ClientCompany $company, UpdateClientCompanyRequest $request)
    {
        (new UpdateClientCompany)->update($company, $request->validated());

        return $this->afterForm('clients.companies.index')->success('Company updated', 'The company was successfully updated.');
    }

    public function destroy(ClientCompany $company)
    {
        $company->archive();

        return redirect()->back()->success('Company archived', 'The company was successfully archived.');
    }

    public function restore(int $companyId)
    {
        $clientCompany = ClientCompany::withArchived()->findOrFail($companyId);

        $this->authorize('restore', $clientCompany);

        $clientCompany->unArchive();

        return redirect()->back()->success('Company restored', 'The restoring of the company was completed successfully.');
    }
}
