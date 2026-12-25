<?php

namespace App\Models;

use App\Events\Task\TimeLogCreated;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\DB;

class TimeLog extends Model
{
    protected $fillable = [
        'task_id',
        'user_id',
        'minutes',
        'work_date',
        'description',
        'timer_start',
        'timer_stop',
    ];

    const UPDATED_AT = null;

    protected $casts = [
        'minutes' => 'integer',
    ];

    public static function runningFor(User $user)
    {
        return self::where('time_logs.user_id', $user->id)
            ->whereNull('minutes')->whereNotNull('timer_start')
            ->joinSub(Task::visibleTo($user)->withoutGlobalScope('ordered')
                ->whereIn('project_id', Project::visibleTo($user)->select('id'))
                ->select('id', 'name', 'project_id'), 'tasks', 'tasks.id', '=', 'time_logs.task_id')
            ->orderBy('timer_start')
            ->get(['time_logs.id', 'time_logs.task_id', 'timer_start', 'tasks.name', 'tasks.project_id']);
    }

    public static function startTimer(Task $task): self
    {
        return DB::transaction(function () use ($task) {
            // Serialize simultaneous starts even when there is no timer row yet.
            Task::lockForUpdate()->findOrFail($task->id);

            return $task->timeLogs()->whereNotNull('timer_start')->firstOrCreate([
                'user_id' => auth()->id(),
                'minutes' => null,
                'timer_stop' => null,
            ], ['timer_start' => now()->timestamp]);
        });
    }

    public function stopTimer(Task $task): void
    {
        abort_if($this->timer_start === null, 422, 'This entry was logged manually.');

        if ($this->timer_stop === null) {
            $stop = now()->timestamp;
            $minutes = (int) round(($stop - $this->timer_start) / 60);
            abort_unless($minutes >= 0 && $minutes <= 65535, 422, 'Timer duration is out of range.');

            $stopped = $task->timeLogs()->whereKey($this->id)->whereNull('timer_stop')
                ->update(['timer_stop' => $stop, 'minutes' => $minutes]);
            $this->refresh();
            if ($stopped) {
                TimeLogCreated::dispatch($task, $this);
            }
        }
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function task(): BelongsTo
    {
        return $this->belongsTo(Task::class);
    }
}
