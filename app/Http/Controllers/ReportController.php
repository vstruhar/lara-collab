<?php

namespace App\Http\Controllers;

use App\Enums\PricingType;
use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use App\Services\InvoiceService;
use Illuminate\Database\Query\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class ReportController extends Controller
{
    public function loggedTimeSum(Request $request): Response
    {
        Gate::allowIf(fn (User $user) => $user->can('view logged time sum report'));

        $filters = $this->filters($request);
        $logs = $this->query($filters);
        $projects = (clone $logs)
            ->leftJoin('client_companies', 'client_companies.id', '=', 'projects.client_company_id')
            ->leftJoin('currencies', 'currencies.id', '=', 'client_companies.currency_id')
            ->select([
                'projects.id as project_id', 'projects.name as project_name', 'projects.rate as project_rate',
                'client_companies.name as company', 'currencies.code as currency',
                'users.id as user_id', 'users.name as user_name',
            ])
            ->selectRaw('SUM(time_logs.minutes) AS total_minutes')
            ->groupBy('projects.id', 'projects.name', 'projects.rate', 'client_companies.name', 'currencies.code', 'users.id', 'users.name')
            ->when($request->user()->can('view user rate'), fn ($query) => $query
                ->addSelect('users.rate as user_rate')->groupBy('users.rate'))
            ->orderBy('projects.name')
            ->orderBy('users.name')
            ->get()
            ->groupBy('project_id')
            ->values();

        return Inertia::render('Reports/LoggedTimeSum', [
            'projects' => $projects,
            'estimates' => $request->user()->can('view tasks') ? $logs
                ->where('tasks.estimation', '>', 0)
                ->select(['tasks.project_id', 'tasks.id', 'tasks.name', 'tasks.number', 'tasks.estimation'])
                ->selectRaw('SUM(time_logs.minutes) AS total_minutes')
                ->groupBy('tasks.project_id', 'tasks.id', 'tasks.name', 'tasks.number', 'tasks.estimation')
                ->orderByRaw('SUM(time_logs.minutes) - tasks.estimation * 60 DESC')
                ->get()->groupBy('project_id') : [],
            'filters' => $filters,
            'dropdowns' => $this->dropdowns(),
        ]);
    }

    public function dailyLoggedTime(Request $request): Response
    {
        Gate::allowIf(fn (User $user) => $user->can('view daily logged time report'));

        $filters = $this->filters($request);
        $items = $this->query($filters)
            ->select(['users.id as user_id', 'users.name as user_name'])
            ->selectRaw('SUM(time_logs.minutes) AS total_minutes, COALESCE(time_logs.work_date, DATE(time_logs.created_at)) AS log_date')
            ->groupBy('users.id', 'users.name', 'log_date')
            ->orderBy('log_date')
            ->get();

        return Inertia::render('Reports/DailyLoggedTime', [
            'items' => $items->groupBy('log_date')->map->pluck('total_minutes', 'user_id'),
            'users' => $items->unique('user_id')->sortBy('user_name')->values()
                ->map(fn ($row) => ['user_id' => $row->user_id, 'user_name' => $row->user_name]),
            'filters' => $filters,
            'dropdowns' => $this->dropdowns(),
        ]);
    }

    public function fixedPriceSum(Request $request): Response
    {
        Gate::allowIf(fn (User $user) => $user->can('view fixed price sum report'));

        $filters = $this->filters($request);
        $users = $this->query($filters, fixed: true)
            ->leftJoin('client_companies', 'client_companies.id', '=', 'projects.client_company_id')
            ->leftJoin('currencies', 'currencies.id', '=', 'client_companies.currency_id')
            ->select(['users.id as user_id', 'currencies.code as currency'])
            ->selectRaw("COALESCE(users.name, 'Unassigned') AS user_name")
            ->selectRaw('SUM(tasks.fixed_price) AS total_fixed_price, COUNT(tasks.id) AS total_tasks')
            ->groupBy('users.id', 'users.name', 'currencies.code')
            ->orderBy('currencies.code')
            ->orderBy('users.name')
            ->get();

        return Inertia::render('Reports/FixedPriceSum', [
            'users' => $users,
            'filters' => $filters,
            'dropdowns' => $this->dropdowns(),
        ]);
    }

    public function unbilled(Request $request): Response
    {
        $user = $request->user();
        Gate::authorize('view invoices');
        Gate::authorize('view project');

        $projects = Project::visibleTo($user)->whereHas('clientCompany')
            ->with(['clientCompany:id,name,currency_id', 'clientCompany.currency:id,code',
                'tasks' => fn ($tasks) => $tasks->visibleTo($user)->availableForInvoice()
                    ->select('id', 'project_id', 'pricing_type', 'fixed_price')
                    ->withSum('timeLogs AS total_minutes', 'minutes'),
            ])
            ->orderBy('name')->get(['id', 'name', 'client_company_id', 'rate'])
            ->filter(fn ($project) => $project->tasks->isNotEmpty())
            ->map(function (Project $project) {
                [$hourly, $fixed] = $project->tasks->partition(fn (Task $task) => $task->isHourly());
                $minutes = (int) $hourly->sum('total_minutes');

                return [
                    'id' => $project->id,
                    'name' => $project->name,
                    'client_id' => $project->client_company_id,
                    'client' => $project->clientCompany->name,
                    'currency' => $project->clientCompany->currency?->code,
                    'tasks' => $project->tasks->count(),
                    'minutes' => $minutes,
                    'fixed' => $fixed->sum('fixed_price'),
                    'estimate' => $minutes && ! $project->rate ? null
                        : InvoiceService::hourlyAmount($minutes, (int) $project->rate) + $fixed->sum('fixed_price'),
                ];
            })->values();

        return Inertia::render('Reports/Unbilled', ['projects' => $projects]);
    }

    private function filters(Request $request): array
    {
        $range = $request->array('dateRange');

        return [
            'projects' => array_map('strval', $request->array('projects')),
            'users' => array_map('strval', $request->array('users')),
            'dateRange' => ! empty($range[0]) && ! empty($range[1])
                ? [Carbon::parse($range[0])->toDateString(), Carbon::parse($range[1])->toDateString()]
                : [today()->subWeek()->toDateString(), today()->toDateString()],
            'completed' => $request->boolean('completed', true),
            'billable' => $request->boolean('billable', true),
        ];
    }

    private function query(array $filters, bool $fixed = false): Builder
    {
        $user = auth()->user();
        $projects = Project::visibleTo($user)->withArchived($user->isAdmin())
            ->select('id', 'name', 'rate', 'client_company_id');
        $query = Task::visibleTo($user)->withArchived($user->isAdmin())
            ->withoutGlobalScope('ordered')->toBase()
            ->joinSub($projects, 'projects', 'projects.id', '=', 'tasks.project_id');

        if ($fixed) {
            $query->where('tasks.pricing_type', PricingType::FIXED->value)
                ->leftJoin('users', 'users.id', '=', 'tasks.assigned_to_user_id');
            $dateColumn = $filters['completed'] ? 'tasks.completed_at' : 'tasks.created_at';
        } else {
            $query->join('time_logs', 'time_logs.task_id', '=', 'tasks.id')
                ->join('users', 'users.id', '=', 'time_logs.user_id')
                ->whereNotNull('time_logs.minutes');
            $dateColumn = DB::raw('COALESCE(time_logs.work_date, time_logs.created_at)');
        }

        return $query->when($filters['projects'], fn ($query, $ids) => $query->whereIn('projects.id', $ids))
            ->when($filters['users'], fn ($query, $ids) => $query->whereIn('users.id', $ids))
            ->whereBetween($dateColumn, [
                Carbon::parse($filters['dateRange'][0])->startOfDay(),
                Carbon::parse($filters['dateRange'][1])->endOfDay(),
            ])
            ->{$filters['completed'] ? 'whereNotNull' : 'whereNull'}('tasks.completed_at')
            ->where('tasks.billable', $filters['billable']);
    }

    private function dropdowns(): array
    {
        return [
            'projects' => Project::dropdownValues(auth()->user()),
            'users' => User::userDropdownValues(),
        ];
    }
}
