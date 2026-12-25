<?php

namespace App\Models;

use App\Enums\PricingType;
use App\Models\Filters\IsNullFilter;
use App\Models\Filters\TaskCompletedFilter;
use App\Models\Filters\TaskOverdueFilter;
use App\Models\Filters\WhereHasFilter;
use App\Models\Filters\WhereInFilter;
use App\Services\RichTextSanitizer;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\Relations\MorphMany;
use Illuminate\Support\Facades\Event;
use Lacodix\LaravelModelFilter\Traits\HasFilters;
use Lacodix\LaravelModelFilter\Traits\IsSearchable;
use LaravelArchivable\Archivable;
use OwenIt\Auditing\Auditable;
use OwenIt\Auditing\Contracts\Auditable as AuditableContract;
use OwenIt\Auditing\Events\AuditCustom;
use Spatie\EloquentSortable\Sortable;
use Spatie\EloquentSortable\SortableTrait;

class Task extends Model implements AuditableContract, Sortable
{
    use Archivable, Auditable, HasFactory, HasFilters, IsSearchable, SortableTrait;

    protected $auditExclude = [
        'order_column',
        'ordered_at',
        'assigned_at',
        'number',
    ];

    protected $fillable = [
        'project_id',
        'group_id',
        'created_by_user_id',
        'assigned_to_user_id',
        'invoice_id',
        'name',
        'number',
        'description',
        'due_on',
        'estimation',
        'priority_id',
        'pricing_type',
        'fixed_price',
        'hidden_from_clients',
        'billable',
        'order_column',
        'assigned_at',
        'completed_at',
    ];

    protected $searchable = [
        'name',
        'number',
    ];

    protected $casts = [
        'due_on' => 'date',
        'completed_at' => 'datetime',
        'hidden_from_clients' => 'boolean',
        'billable' => 'boolean',
        'estimation' => 'float',
        'priority' => 'integer',
        'fixed_price' => 'integer',
        'pricing_type' => PricingType::class,
    ];

    protected $appends = [
        'price',
    ];

    protected function description(): Attribute
    {
        return Attribute::make(
            get: fn (?string $value): ?string => RichTextSanitizer::cleanStored($value),
            set: fn (?string $value): ?string => RichTextSanitizer::cleanStored($value),
        );
    }

    protected $observables = [
        'archived',
        'unArchived',
    ];

    public array $defaultWith = [
        'project:id,name,rate',
        'createdByUser:id,name,avatar',
        'assignedToUser:id,name,avatar',
        'subscribedUsers:id',
        'labels:id,name,color',
        'priority:id,label,color,order',
        'attachments',
        'subtasks',
        'recurrence',
        'timeLogs.user:id,name',
    ];

    public function filters(): array
    {
        return [
            (new WhereInFilter('group_id'))->setQueryName('groups'),
            (new WhereInFilter('assigned_to_user_id'))->setQueryName('assignees'),
            (new TaskOverdueFilter('due_on'))->setQueryName('overdue'),
            (new IsNullFilter('due_on'))->setQueryName('not_set'),
            (new TaskCompletedFilter('completed_at'))->setQueryName('status'),
            (new WhereHasFilter('labels'))->setQueryName('labels'),
        ];
    }

    protected static function booted(): void
    {
        static::addGlobalScope('ordered', function ($query) {
            $query->ordered();
        });

        static::archived(function (Task $task): void {
            $task->recordChange('archived', 'archived_at', null, $task->archived_at);
        });
    }

    public function scopeBoardOrder(Builder $query): Builder
    {
        return $query->withoutGlobalScope('ordered')
            ->orderByRaw('COALESCE(tasks.ordered_at, tasks.created_at) DESC')
            ->orderBy('tasks.order_column')
            ->orderByDesc('tasks.id');
    }

    public static function saveTaskOrder(Project $project, array $taskIds): void
    {
        // Give the reordered rows a shared timestamp so their positions decide the order.
        Task::setNewOrder($taskIds, modifyQuery: fn ($query) => $query->whereBelongsTo($project));
        $project->tasks()->whereKey($taskIds)->update(['ordered_at' => now()]);
    }

    public function generateTags(): array
    {
        return request()->routeIs('mcp.server') ? ['mcp'] : [];
    }

    public function recordChange(string $event, string $field, mixed $old, mixed $new): void
    {
        if ($old === $new || ! static::isAuditingEnabled() || static::isAuditingDisabled()) {
            return;
        }

        // Keep custom audit state separate from subsequent edits on this task.
        $task = clone $this;
        $task->auditEvent = $event;
        $task->isCustomEvent = true;
        $task->auditCustomOld = [$field => $old];
        $task->auditCustomNew = [$field => $new];
        Event::dispatch(new AuditCustom($task));
    }

    public function scopeWithDefault(Builder $query)
    {
        $query->with($this->defaultWith);
    }

    public function scopeOpenAssignmentsFor(Builder $query, User $user): void
    {
        $mine = fn ($items) => $items->where('assigned_to_user_id', $user->id)->whereNull('completed_at');

        // Use both assignee indexes and return each parent once, even with multiple assigned subtasks.
        $assigned = $mine(self::withoutGlobalScope('ordered'))->select('id as assignment_id')
            ->union($mine(Subtask::query())->select('task_id'));

        $query->visibleTo($user)
            ->joinSub($assigned, 'assignments', 'assignments.assignment_id', '=', 'tasks.id')
            ->withoutGlobalScope('ordered')
            ->select([
                'tasks.id', 'tasks.name', 'tasks.number', 'tasks.due_on', 'tasks.assigned_to_user_id',
                'tasks.completed_at', 'tasks.assigned_at', 'tasks.group_id', 'tasks.project_id', 'tasks.priority_id',
            ])
            ->with([
                'taskGroup:id,name',
                'priority:id,label,color',
                'subtasks' => fn ($items) => $mine($items)->select('id', 'task_id', 'name'),
            ]);
    }

    public function scopeVisibleTo(Builder $query, User $user): void
    {
        if (! $user->hasRole('client')) {
            return;
        }

        $query->where($query->qualifyColumn('hidden_from_clients'), false);
    }

    public function isHiddenFrom(User $user): bool
    {
        return $this->hidden_from_clients && $user->hasRole('client');
    }

    public function scopeAvailableForInvoice(Builder $query, ?int $invoiceId = null): void
    {
        $query->withArchived()
            ->whereNotNull('completed_at')
            ->where('billable', true)
            ->where(fn ($tasks) => $tasks->whereNull('archived_at')->whereNull('invoice_id')
                ->when($invoiceId, fn ($tasks) => $tasks->orWhere('invoice_id', $invoiceId)));
    }

    public function loadDefault()
    {
        return $this->load($this->defaultWith);
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function taskGroup(): BelongsTo
    {
        return $this->belongsTo(TaskGroup::class, 'group_id');
    }

    public function createdByUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by_user_id');
    }

    public function assignedToUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_to_user_id');
    }

    public function invoice(): BelongsTo
    {
        return $this->belongsTo(Invoice::class);
    }

    public function priority(): BelongsTo
    {
        return $this->belongsTo(TaskPriority::class, 'priority_id');
    }

    public function subscribedUsers(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'subscribe_task');
    }

    public function labels(): BelongsToMany
    {
        return $this->belongsToMany(Label::class);
    }

    public function attachments(): HasMany
    {
        return $this->hasMany(Attachment::class);
    }

    public function recurrence(): HasOne
    {
        return $this->hasOne(TaskRecurrence::class);
    }

    public function subtasks(): HasMany
    {
        return $this->hasMany(Subtask::class)->orderBy('order_column')->orderBy('id');
    }

    public function addSubtask(array $attributes): Subtask
    {
        $item = $this->subtasks()->create($attributes);
        $this->recordChange('subtask_created', 'subtask', null, $item->historyValues());

        return $item;
    }

    public function timeLogs(): HasMany
    {
        return $this->hasMany(TimeLog::class);
    }

    public function comments(): HasMany
    {
        return $this->hasMany(Comment::class);
    }

    public function activities(): MorphMany
    {
        return $this->morphMany(Activity::class, 'activity_capable');
    }

    public function isFixedPrice(): bool
    {
        return $this->pricing_type === PricingType::FIXED;
    }

    public function isHourly(): bool
    {
        return $this->pricing_type === PricingType::HOURLY;
    }

    public function getPriceAttribute(): ?int
    {
        if ($this->isFixedPrice()) {
            return $this->fixed_price;
        }

        // For hourly pricing, calculate based on time logs if needed
        if ($this->isHourly()) {
            $totalMinutes = array_key_exists('total_minutes', $this->attributes)
                ? (int) $this->total_minutes
                : $this->timeLogs->sum('minutes');
            $hourlyRate = $this->project->rate ?? 0;

            return (int) round($totalMinutes * $hourlyRate / 60);
        }

        return null;
    }
}
