<?php

namespace App\Http\Controllers\MyWork;

use App\Http\Controllers\Controller;
use App\Models\Project;
use App\Models\User;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class MyWorkTaskController extends Controller
{
    public function index(Request $request): Response
    {
        /** @var User */
        $user = auth()->user();

        $prioritySort = data_get($request->input('sort', []), 'priority');

        return Inertia::render('MyWork/Tasks/Index', [
            'projects' => fn () => Project::visibleTo($user)
                ->select('id', 'name', 'client_company_id')
                ->with([
                    'clientCompany:id,name',
                    'tasks' => function ($query) use ($user, $prioritySort) {
                        $query->openAssignmentsFor($user)
                            ->when($prioritySort, function ($query, $direction) {
                                $direction = $direction === 'asc' ? 'asc' : 'desc';

                                $query
                                    ->leftJoin('task_priorities', 'tasks.priority_id', '=', 'task_priorities.id')
                                    ->orderByRaw('tasks.priority_id IS NULL')
                                    ->orderBy('task_priorities.order', $direction);
                            })
                            ->orderByRaw('tasks.due_on IS NULL')
                            ->orderBy('tasks.due_on')
                            ->orderBy('tasks.id')
                            ->with('labels:id,name,color');
                    },
                ])
                ->withExists('favoritedByAuthUser AS favorite')
                ->orderBy('favorite', 'desc')
                ->orderBy('name', 'asc')
                ->get(),
        ]);
    }
}
