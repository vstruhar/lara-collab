<?php

namespace App\Http\Controllers\Task;

use App\Events\Task\TimeLogCreated;
use App\Events\Task\TimeLogDeleted;
use App\Http\Controllers\Controller;
use App\Http\Requests\TimeLog\StoreTimeLogRequest;
use App\Models\Project;
use App\Models\Task;
use App\Models\TimeLog;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class TimeLogController extends Controller
{
    public function startTimer(Project $project, Task $task): JsonResponse
    {
        $this->authorize('create', [TimeLog::class, $project]);

        $timeLog = DB::transaction(function () use ($task) {
            // Serialize simultaneous starts even when there is no timer row yet.
            Task::lockForUpdate()->findOrFail($task->id);

            return $task->timeLogs()->whereNotNull('timer_start')->firstOrCreate([
                'user_id' => auth()->id(),
                'minutes' => null,
                'timer_stop' => null,
            ], ['timer_start' => now()->timestamp]);
        });

        return response()->json(['timeLog' => $timeLog->load(['user:id,name'])]);
    }

    public function stopTimer(Project $project, Task $task, TimeLog $timeLog): JsonResponse
    {
        $this->authorize('create', [TimeLog::class, $project]);

        if ($timeLog->user_id !== auth()->id()) {
            abort(403);
        }

        abort_if($timeLog->timer_start === null, 422, 'This entry was logged manually.');

        if ($timeLog->timer_stop === null) {
            $stop = now()->timestamp;
            $minutes = (int) round(($stop - $timeLog->timer_start) / 60);
            abort_unless($minutes >= 0 && $minutes <= 65535, 422, 'Timer duration is out of range.');

            $stopped = $task->timeLogs()->whereKey($timeLog->id)->whereNull('timer_stop')
                ->update(['timer_stop' => $stop, 'minutes' => $minutes]);
            $timeLog->refresh();
            if ($stopped) {
                TimeLogCreated::dispatch($task, $timeLog);
            }
        }

        return response()->json(['timeLog' => $timeLog->load(['user:id,name'])]);
    }

    public function store(StoreTimeLogRequest $request, Project $project, Task $task): JsonResponse
    {
        $this->authorize('create', [TimeLog::class, $project]);

        $timeLog = $task->timeLogs()->create(
            $request->validated() + ['user_id' => auth()->id()]
        );

        TimeLogCreated::dispatch($task, $timeLog);

        return response()->json(['timeLog' => $timeLog->load(['user:id,name'])]);
    }

    public function destroy(Project $project, Task $task, TimeLog $timeLog): JsonResponse
    {
        $this->authorize('delete', [$timeLog, $project]);

        $timeLog->delete();

        TimeLogDeleted::dispatch($task, $timeLog->id);

        return response()->json();
    }
}
