<?php

namespace App\Http\Controllers\Client;

use App\Actions\Client\CreateClient;
use App\Actions\Client\UpdateClient;
use App\Http\Controllers\Controller;
use App\Http\Requests\Client\StoreClientRequest;
use App\Http\Requests\Client\UpdateClientRequest;
use App\Http\Resources\Client\ClientResource;
use App\Models\ClientCompany;
use App\Models\User;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ClientUserController extends Controller
{
    public function index(Request $request): Response
    {
        abort_if(! $request->user()->can('view client users'), 401);

        $clients = User::role('client')->searchByQueryString();
        if ($request->query('company') === 'none') {
            $clients->doesntHave('clientCompanies');
        } elseif ($request->filled('company')) {
            $clients->whereHas('clientCompanies', fn ($query) => $query->whereKey($request->integer('company')));
        }

        return Inertia::render('Clients/Users/Index', [
            ...$this->directory($request, $clients->sortByQueryString()->with('clientCompanies:id,name'), ClientResource::class),
            'companies' => ClientCompany::whereHas('clients', fn ($query) => $query->withArchived()->role('client'))
                ->orderBy('name')
                ->get(['id', 'name'])
                ->map(fn ($company) => ['value' => (string) $company->id, 'label' => $company->name]),
        ]);
    }

    public function create()
    {
        abort_if(! request()->user()->can('create client user'), 401);

        return Inertia::render('Clients/Users/Form', [
            'dropdowns' => [
                'companies' => ClientCompany::dropdownValues(),
            ],
        ]);
    }

    public function store(StoreClientRequest $request)
    {
        abort_if(! request()->user()->can('create client user'), 401);

        $client = (new CreateClient)->create($request->validated());

        if (empty($request->companies) && $request->user()->can('create client company')) {
            if ($request->header('X-Modal-Form')) {
                Inertia::flash('newClientId', $client->id);

                return $this->afterForm('clients.users.index')->success('Client created', 'You can now create a company for the client.');
            }

            return redirect()
                ->route('clients.companies.create', ['client_id' => $client->id])
                ->success('Client created', 'A new client was successfully created. Now you can create a company for the client.');
        }

        return $this->afterForm('clients.users.index')->success('Client created', 'A new client was successfully created.');
    }

    public function edit(User $user)
    {
        abort_if(! request()->user()->can('edit client user'), 401);

        abort_unless($user->hasExactRoles('client'), 404);

        return Inertia::render('Clients/Users/Form', [
            'item' => [...(new ClientResource($user))->resolve(), 'phone' => $user->phone],
            'dropdowns' => [
                'companies' => ClientCompany::dropdownValues(),
            ],
        ]);
    }

    public function update(User $user, UpdateClientRequest $request)
    {
        (new UpdateClient)->update($user, $request->validated());

        return $this->afterForm('clients.users.index')->success('Client updated', 'The client was successfully updated.');
    }

    public function destroy(User $user)
    {
        abort_if(! request()->user()->can('archive client user'), 401);

        abort_unless($user->hasExactRoles('client'), 404);

        if (auth()->id() === $user->id) {
            return redirect()->route('clients.users.index')->warning('Action stopped', 'You cannot archive the client with whom you are currently logged in.');
        }
        $user->archive();

        return redirect()->back()->success('Client archived', 'The client was successfully archived.');
    }

    public function restore(int $userId)
    {
        abort_if(! request()->user()->can('restore client user'), 401);

        $user = User::withArchived()->findOrFail($userId);
        abort_unless($user->hasExactRoles('client'), 404);

        $user->unArchive();

        return redirect()->back()->success('Client restored', 'The restoring of the client was completed successfully.');
    }
}
