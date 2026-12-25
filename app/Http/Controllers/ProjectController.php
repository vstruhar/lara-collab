<?php

namespace App\Http\Controllers;

use App\Events\DashboardUpdated;
use App\Http\Requests\Project\StoreProjectRequest;
use App\Http\Requests\Project\UpdateProjectRequest;
use App\Http\Resources\Project\ProjectResource;
use App\Models\ClientCompany;
use App\Models\Currency;
use App\Models\Project;
use App\Models\User;
use App\Services\PermissionService;
use App\Services\ProjectService;
use Illuminate\Http\Request;
use Inertia\Inertia;

class ProjectController extends Controller
{
    public function __construct()
    {
        $this->authorizeResource(Project::class, 'project');
    }

    public function index(Request $request)
    {
        return Inertia::render('Projects/Index', [
            'items' => fn () => ProjectResource::collection(
                Project::searchByQueryString()
                    ->visibleTo($request->user())
                    ->when($request->has('archived'), fn ($query) => $query->onlyArchived())
                    ->with([
                        'clientCompany:id,name,currency_id',
                        'clientCompany.currency:id,code',
                        'clientCompany.clients:id,name,avatar',
                        'clientCompany.clients.roles:id,name',
                        'users:id,name,avatar',
                        'users.roles:id,name',
                    ])
                    ->withTaskCountsFor($request->user())
                    ->withBudgetUsageFor($request->user())
                    ->withExists('favoritedByAuthUser AS favorite')
                    ->orderBy('favorite', 'desc')
                    ->orderBy('name', 'asc')
                    ->get()
            ),
        ]);
    }

    public function create()
    {
        return Inertia::render('Projects/Form', [
            'workflowDefaults' => Project::DEFAULT_MCP_GROUPS,
            'dropdowns' => [
                'groups' => Project::DEFAULT_TASK_GROUPS,
                'companies' => ClientCompany::dropdownValues(),
                'users' => User::userDropdownValues(),
                'currencies' => Currency::dropdownValues(['with' => ['clientCompanies:id,currency_id']]),
            ],
        ]);
    }

    public function store(StoreProjectRequest $request)
    {
        $data = $request->safe()->except(array_keys(Project::DEFAULT_MCP_GROUPS));

        $data['rate'] = (int) round(($data['rate'] ?? 0) * 100);

        if (isset($data['budget_amount'])) {
            $data['budget_amount'] = (int) round($data['budget_amount'] * 100);
        }

        $project = Project::create($data);

        $project->users()->attach($data['users']);

        $groupIds = $project->taskGroups()->createMany(Project::DEFAULT_TASK_GROUPS)->pluck('id', 'name');
        foreach (Project::DEFAULT_MCP_GROUPS as $field => $default) {
            $project->$field = $groupIds->get($request->validated($field, $default));
        }
        $project->save();

        DashboardUpdated::forProject($project->id);

        return $this->afterForm('projects.index')->success('Project created', 'A new project was successfully created.');
    }

    public function edit(Project $project)
    {
        return Inertia::render('Projects/Form', [
            'item' => $project->loadMissing('users:id')->makeVisible(['budget_hours', 'budget_amount']),
            'dropdowns' => [
                'groups' => $project->taskGroups()->get(['id', 'name']),
                'companies' => ClientCompany::dropdownValues(),
                'users' => User::userDropdownValues(),
                'currencies' => Currency::dropdownValues(['with' => ['clientCompanies:id,currency_id']]),
            ],
        ]);
    }

    public function update(UpdateProjectRequest $request, Project $project)
    {
        $data = $request->validated();

        if (isset($data['budget_amount'])) {
            $data['budget_amount'] = (int) round($data['budget_amount'] * 100);
        }
        if (array_key_exists('rate', $data)) {
            $data['rate'] = (int) round($data['rate'] * 100);
        }

        $previous = PermissionService::projectViewers($project->id)->pluck('id')->all();
        $project->update($data);

        $project->users()->sync($data['users']);
        DashboardUpdated::forProject($project->id, $previous);

        return $this->afterForm('projects.index')->success('Project updated', 'The project was successfully updated.');
    }

    public function destroy(Project $project)
    {
        $viewers = PermissionService::projectViewers($project->id)->pluck('id')->all();
        $project->archive();
        DashboardUpdated::dispatch($viewers);

        return redirect()->back()->success('Project archived', 'The project was successfully archived.');
    }

    public function restore(int $projectId)
    {
        $project = Project::withArchived()->findOrFail($projectId);

        $this->authorize('restore', $project);

        $project->unArchive();
        DashboardUpdated::forProject($project->id);

        return redirect()->back()->success('Project restored', 'The restoring of the project was completed successfully.');
    }

    public function favoriteToggle(Project $project)
    {
        $this->authorize('view', $project);

        auth()->user()->toggleFavorite($project);
        DashboardUpdated::dispatch([auth()->id()]);

        return redirect()->back();
    }

    public function userAccess(Request $request, Project $project)
    {
        $this->authorize('editUserAccess', $project);

        $userIds = array_merge(
            $request->get('users', []),
            $request->get('clients', [])
        );

        $previous = PermissionService::projectViewers($project->id)->pluck('id')->all();
        (new ProjectService($project))->updateUserAccess($userIds);
        DashboardUpdated::forProject($project->id, $previous);

        return redirect()->back();
    }
}
