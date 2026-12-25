<?php

namespace App\Http\Controllers\Task;

use App\Http\Controllers\Controller;
use App\Models\Project;
use App\Models\Task;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class DependencyController extends Controller
{
    public function index(Project $project, Task $task): JsonResponse
    {
        $this->authorize('viewAny', [Task::class, $project]);

        $visible = $project->tasks()->visibleTo(auth()->user())->toBase();
        $columns = ['id', 'name', 'number', 'completed_at'];

        return response()->json([
            'blocked_by' => (clone $visible)->whereIn('id', DB::table('task_dependencies')
                ->where('task_id', $task->id)->select('blocker_id'))->get($columns),
            'blocks' => $visible->whereIn('id', DB::table('task_dependencies')
                ->where('blocker_id', $task->id)->select('task_id'))->get($columns),
        ]);
    }

    public function update(Request $request, Project $project, Task $task): JsonResponse
    {
        $this->authorize('viewAny', [Task::class, $project]);
        $this->authorize('update', [$task, $project]);

        $data = $request->validate([
            'other_id' => ['required', 'integer'],
            'direction' => ['required', 'in:blocked_by,blocks'],
            'linked' => ['required', 'boolean'],
        ]);

        DB::transaction(function () use ($project, $task, $data) {
            // Serialize the cycle check with concurrent link changes in the same project.
            Project::lockForUpdate()->findOrFail($project->id);
            $other = $project->tasks()->visibleTo(auth()->user())->findOrFail($data['other_id']);
            $this->authorize('update', [$other, $project]);
            [$id, $blocker] = $data['direction'] === 'blocked_by' ? [$task->id, $other->id] : [$other->id, $task->id];
            $pair = ['task_id' => $id, 'blocker_id' => $blocker];

            if (! $data['linked']) {
                DB::table('task_dependencies')->where($pair)->delete();

                return;
            }

            // Include archived links so restoring a task cannot create a cycle.
            $edges = DB::table('task_dependencies')
                ->whereIn('task_id', $project->tasks()->withArchived()->withoutGlobalScope('ordered')->select('id'))
                ->get()->groupBy('task_id');
            $pending = [$blocker];
            $visited = [];
            while ($pending) {
                $next = array_pop($pending);
                if ($next === $id) {
                    throw ValidationException::withMessages(['other_id' => 'This link would create a circular dependency.']);
                }
                if (! isset($visited[$next])) {
                    $visited[$next] = true;
                    foreach ($edges[$next] ?? [] as $edge) {
                        $pending[] = $edge->blocker_id;
                    }
                }
            }
            DB::table('task_dependencies')->updateOrInsert($pair);
        });

        return $this->index($project, $task);
    }
}
