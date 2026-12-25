<?php

namespace App\Models;

use App\Enums\PricingType;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphMany;
use Lacodix\LaravelModelFilter\Traits\IsSearchable;
use Lacodix\LaravelModelFilter\Traits\IsSortable;
use LaravelArchivable\Archivable;
use Overtrue\LaravelFavorite\Traits\Favoriteable;
use OwenIt\Auditing\Auditable;
use OwenIt\Auditing\Contracts\Auditable as AuditableContract;

class Project extends Model implements AuditableContract
{
    use Archivable, Auditable, Favoriteable, IsSearchable, IsSortable;

    public const DEFAULT_TASK_GROUPS = [
        ['name' => 'Backlog'],
        ['name' => 'Todo'],
        ['name' => 'In progress'],
        ['name' => 'QA'],
        ['name' => 'Done'],
        ['name' => 'Deployed'],
    ];

    public const DEFAULT_MCP_GROUPS = [
        'mcp_work_group_id' => 'In progress',
        'mcp_review_group_id' => 'QA',
        'mcp_done_group_id' => 'Done',
    ];

    protected $fillable = [
        'name',
        'description',
        'default_pricing_type',
        'mcp_work_group_id',
        'mcp_review_group_id',
        'mcp_done_group_id',
        'budget_hours',
        'budget_amount',
        'rate',
        'client_company_id',
    ];

    protected $hidden = ['budget_hours', 'budget_amount'];

    protected $searchable = [
        'name',
    ];

    protected $observables = [
        'archived',
        'unArchived',
    ];

    protected $casts = [
        'default_pricing_type' => PricingType::class,
    ];

    public function scopeVisibleTo(Builder $query, User $user): void
    {
        if ($user->isAdmin()) {
            return;
        }

        $query->where(function (Builder $access) use ($user) {
            $access->whereHas('clientCompany.clients', fn ($query) => $query->whereKey($user->id))
                ->orWhereHas('users', fn ($query) => $query->whereKey($user->id));
        });
    }

    public function scopeWithTaskCountsFor(Builder $query, User $user): void
    {
        $query->withCount([
            'tasks AS all_tasks_count' => fn ($tasks) => $tasks->visibleTo($user),
            'tasks AS completed_tasks_count' => fn ($tasks) => $tasks->visibleTo($user)->whereNotNull('completed_at'),
            'tasks AS overdue_tasks_count' => fn ($tasks) => $tasks->visibleTo($user)->whereNull('completed_at')->whereDate('due_on', '<', today()),
        ]);
    }

    public function scopeWithBudgetUsageFor(Builder $query, User $user): void
    {
        if (! $user->can('edit project') || ! $user->can('view time logs')) {
            return;
        }

        $tasks = Task::visibleTo($user)->withArchived()->withoutGlobalScope('ordered')
            ->whereColumn('project_id', 'projects.id');
        $minutes = (clone $tasks)->join('time_logs', 'time_logs.task_id', '=', 'tasks.id')
            ->selectRaw('SUM(time_logs.minutes)');

        $query->addSelect([
            'logged_minutes' => (clone $minutes)->whereNotNull('projects.budget_hours'),
            'billable_minutes' => $minutes->whereNotNull('projects.budget_amount')
                ->where('billable', true)->where('pricing_type', PricingType::HOURLY),
            'fixed_charges' => $tasks->whereNotNull('projects.budget_amount')
                ->where('billable', true)->where('pricing_type', PricingType::FIXED)
                ->selectRaw('SUM(tasks.fixed_price)'),
        ]);
    }

    public function scopeWithInvoiceTasksFor(Builder $query, User $user, ?int $invoiceId = null): void
    {
        $query->with(['tasks' => fn ($tasks) => $tasks->visibleTo($user)
            ->availableForInvoice($invoiceId)
            ->with(['labels:id,name,color', 'project:id,name,rate'])
            ->withSum('timeLogs AS total_minutes', 'minutes')]);
    }

    public function clientCompany(): BelongsTo
    {
        return $this->belongsTo(ClientCompany::class);
    }

    public function users(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'project_user_access');
    }

    public function taskGroups(): HasMany
    {
        return $this->hasMany(TaskGroup::class);
    }

    public function tasks(): HasMany
    {
        return $this->hasMany(Task::class);
    }

    public function notes(): HasMany
    {
        return $this->hasMany(Note::class);
    }

    public function favoritedByAuthUser(): BelongsToMany
    {
        return $this->belongsToMany(
            config('auth.providers.users.model'),
            config('favorite.favorites_table'),
            'favoriteable_id',
            config('favorite.user_foreign_key')
        )
            ->where('favoriteable_type', $this->getMorphClass())
            ->where('user_id', auth()->id());
    }

    public function activities(): MorphMany
    {
        return $this->morphMany(Activity::class, 'activity_capable');
    }

    public static function dropdownValues(User $user): array
    {
        return self::visibleTo($user)
            ->orderBy('name')
            ->get(['id', 'name'])
            ->map(fn ($project) => ['value' => (string) $project->id, 'label' => $project->name])
            ->toArray();
    }
}
