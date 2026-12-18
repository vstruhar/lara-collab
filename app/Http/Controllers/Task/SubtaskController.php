<?php

namespace App\Http\Controllers\Task;

use App\Http\Controllers\Controller;
use App\Models\Project;
use App\Models\Subtask;
use App\Models\Task;
use App\Services\SubtaskService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SubtaskController extends Controller
{
    public function store(Request $request, Project $project, Task $task): JsonResponse
    {
        $this->authorize('update', [$task, $project]);
        SubtaskService::save($project, $task, $request->all());

        return response()->json($task->subtasks);
    }

    public function update(Request $request, Project $project, Task $task, Subtask $subtask): JsonResponse
    {
        if ($request->has('completed')) {
            $this->authorize('complete', [Task::class, $project]);
            SubtaskService::complete($task, $subtask, $request->all());
        } else {
            $this->authorize('update', [$task, $project]);
            SubtaskService::save($project, $task, $request->all(), $subtask);
        }

        return response()->json($task->subtasks);
    }

    public function destroy(Project $project, Task $task, Subtask $subtask): JsonResponse
    {
        $this->authorize('update', [$task, $project]);
        SubtaskService::delete($task, $subtask);

        return response()->json($task->subtasks);
    }

    public function reorder(Request $request, Project $project, Task $task): JsonResponse
    {
        $this->authorize('reorder', [Task::class, $project]);
        SubtaskService::reorder($task, $request->all());

        return response()->json($task->subtasks);
    }
}
