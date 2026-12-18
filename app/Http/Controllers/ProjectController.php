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
            'items' => ProjectResource::collection(
                Project::searchByQueryString()
                    ->visibleTo($request->user())
                    ->when($request->has('archived'), fn ($query) => $query->onlyArchived())
                    ->with([
                        'clientCompany:id,name',
                        'clientCompany.clients:id,name,avatar',
                        'users:id,name,avatar',
                    ])
                    ->withTaskCountsFor($request->user())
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
            'dropdowns' => [
                'companies' => ClientCompany::dropdownValues(),
                'users' => User::userDropdownValues(),
                'currencies' => Currency::dropdownValues(['with' => ['clientCompanies:id,currency_id']]),
            ],
        ]);
    }

    public function store(StoreProjectRequest $request)
    {
        $data = $request->validated();

        $data['rate'] = (int) round(($data['rate'] ?? 0) * 100);

        $project = Project::create($data);

        $project->users()->attach($data['users']);

        $groups = $project->taskGroups()->createMany([
            ['name' => 'Backlog'],
            ['name' => 'Todo'],
            ['name' => 'In progress'],
            ['name' => 'QA'],
            ['name' => 'Done'],
            ['name' => 'Deployed'],
        ]);
        $project->update([
            'mcp_work_group_id' => $groups->firstWhere('name', 'In progress')->id,
            'mcp_review_group_id' => $groups->firstWhere('name', 'QA')->id,
        ]);

        DashboardUpdated::forProject($project->id);

        return $this->afterForm('projects.index')->success('Project created', 'A new project was successfully created.');
    }

    public function edit(Project $project)
    {
        return Inertia::render('Projects/Form', [
            'item' => $project->loadMissing('users:id'),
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
