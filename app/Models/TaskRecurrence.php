<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;

class TaskRecurrence extends Model
{
    public $timestamps = false;

    public $incrementing = false;

    protected $primaryKey = 'task_id';

    protected $visible = ['frequency', 'next_on'];

    public static function rules(): array
    {
        return [
            'recurrence' => ['nullable', 'array:frequency,next_on', 'size:2', Rule::prohibitedIf(! auth()->user()->can('edit task'))],
            'recurrence.frequency' => ['required_with:recurrence', 'in:weekly,monthly'],
            'recurrence.next_on' => ['required_with:recurrence', 'date_format:Y-m-d', 'after:today'],
        ];
    }

    public static function schedule(Task $task, ?array $schedule): void
    {
        if (! $schedule) {
            $task->recurrence()->delete();

            return;
        }

        self::upsert([
            'task_id' => $task->id,
            'user_id' => auth()->id(),
            'frequency' => $schedule['frequency'],
            'next_on' => $schedule['next_on'],
            'anchor_day' => Carbon::parse($schedule['next_on'])->day,
        ], ['task_id']);
    }

    public function advance(): void
    {
        $next = Carbon::parse($this->next_on);
        do {
            if ($this->frequency === 'weekly') {
                $next->addWeek();
            } else {
                // Keep the original day through short months.
                $next->addMonthNoOverflow();
                $next->day(min($this->anchor_day, $next->daysInMonth));
            }
        } while ($next->lte(today()));

        $this->next_on = $next->toDateString();
        $this->save();
    }
}
