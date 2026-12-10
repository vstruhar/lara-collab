<?php

namespace App\Http\Middleware;

use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureTaskIsVisible
{
    public function handle(Request $request, Closure $next): Response
    {
        $project = $request->route('project');
        $task = $request->route('task');
        $user = $request->user();

        if ($task instanceof Task && $project instanceof Project && (int) $task->project_id !== (int) $project->getKey()) {
            abort(404);
        }

        if ($task instanceof Task && $user instanceof User && $task->isHiddenFrom($user)) {
            abort(404);
        }

        return $next($request);
    }
}
